import {
  turnRequestSchema,
  feedbackRequestSchema,
  talkInstructions,
  feedbackInstructions,
  FEEDBACK_SCHEMA
} from "./conversation.mjs";
import {
  streamText,
  generateText,
  generateStructured,
  moderateText
} from "./ai-service.mjs";

function badRequest(res, parsed) {
  return res.status(400).json({
    error: "Los datos enviados no son válidos.",
    code: "BAD_REQUEST",
    details: parsed.error.issues.map(issue => ({
      path: issue.path.join("."),
      message: issue.message
    }))
  });
}

function providerError(res, error, stage) {
  const status = Number(error?.status || error?.statusCode || 0);
  const code = String(error?.code || "");
  console.error("Aura100 conversation provider failure:", JSON.stringify({
    stage,
    status: status || undefined,
    code: code || undefined,
    type: error?.type || undefined,
    name: error?.name || undefined,
    requestId: error?.request_id || error?.requestId || undefined
  }));

  if (code === "AI_NOT_CONFIGURED") {
    return res.status(503).json({
      error: "El servicio de IA no está configurado en el servidor.",
      code: "AI_NOT_CONFIGURED"
    });
  }
  if (status === 401 || status === 403) {
    return res.status(503).json({
      error: "El proveedor de IA rechazó la configuración de acceso. Revisa la configuración privada del servidor.",
      code: "AI_PROVIDER_AUTH"
    });
  }
  if (status === 404) {
    return res.status(503).json({
      error: "El modelo configurado no está disponible para esta cuenta. Revisa OPENAI_TALK_MODEL u OPENAI_MODEL.",
      code: "AI_MODEL_UNAVAILABLE"
    });
  }
  if (status === 429) {
    return res.status(429).json({
      error: "El servicio de IA alcanzó su límite temporal o de uso. Inténtalo más tarde.",
      code: "AI_PROVIDER_LIMIT"
    });
  }
  if (status >= 500) {
    return res.status(502).json({
      error: "El proveedor de IA no está disponible temporalmente. Inténtalo de nuevo en unos minutos.",
      code: "AI_PROVIDER_UNAVAILABLE"
    });
  }
  return res.status(502).json({
    error: "No se pudo generar la respuesta de Aura100. Revisa la configuración del servicio e inténtalo nuevamente.",
    code: "AI_PROVIDER_ERROR"
  });
}

export function registerTalkRoutes(app) {
  app.post("/api/ai/talk", async (req, res, next) => {
    const parsed = turnRequestSchema.safeParse(req.body);
    if (!parsed.success) return badRequest(res, parsed);

    const data = parsed.data;
    const controller = new AbortController();
    res.on("close", () => {
      if (!res.writableEnded) controller.abort();
    });

    try {
      let inputFlagged;
      try {
        inputFlagged = await moderateText(data.message);
      } catch (error) {
        if (controller.signal.aborted) return;
        return providerError(res, error, "input_moderation");
      }
      if (inputFlagged) {
        return res.status(422).json({
          error: "No puedo procesar ese contenido. Reformula el mensaje como una conversación segura.",
          code: "CONTENT_REVIEW_REQUIRED"
        });
      }

      const instructions = talkInstructions(data.level, data.scenario);
      const input = [...data.history, { role: "user", content: data.message }];
      let reply = "";

      try {
        for await (const delta of streamText({
          instructions,
          input,
          maxOutputTokens: 600,
          signal: controller.signal
        })) {
          reply += delta;
        }
        if (!reply.trim()) {
          const error = new Error("Empty conversation stream");
          error.code = "EMPTY_AI_RESPONSE";
          throw error;
        }
      } catch (streamError) {
        if (controller.signal.aborted) return;
        console.error("Aura100 conversation stream fallback:", JSON.stringify({
          status: streamError?.status || streamError?.statusCode || undefined,
          code: streamError?.code || undefined,
          name: streamError?.name || undefined,
          requestId: streamError?.request_id || streamError?.requestId || undefined
        }));

        // If streaming fails, retry once through the standard Responses API call.
        try {
          reply = await generateText({
            instructions,
            input,
            maxOutputTokens: 600
          });
        } catch (fallbackError) {
          if (controller.signal.aborted) return;
          return providerError(res, fallbackError, "generation_fallback");
        }
      }

      if (!reply.trim()) {
        return res.status(502).json({
          error: "La conversación no produjo una respuesta. Inténtalo nuevamente.",
          code: "EMPTY_AI_RESPONSE"
        });
      }

      let outputFlagged;
      try {
        outputFlagged = await moderateText(reply);
      } catch (error) {
        if (controller.signal.aborted) return;
        return providerError(res, error, "output_moderation");
      }
      if (outputFlagged) {
        return res.status(502).json({
          error: "La respuesta generada no pudo mostrarse.",
          code: "OUTPUT_BLOCKED"
        });
      }

      if (controller.signal.aborted) return;
      res.status(200);
      res.setHeader("Content-Type", "text/plain; charset=utf-8");
      res.setHeader("X-Accel-Buffering", "no");
      res.flushHeaders();

      // Keep the existing chunked response contract used by ai-client.js.
      for (let index = 0; index < reply.length; index += 28) {
        if (controller.signal.aborted) return;
        res.write(reply.slice(index, index + 28));
        if (index + 28 < reply.length) {
          await new Promise(resolve => setTimeout(resolve, 14));
        }
      }
      res.end();
    } catch (error) {
      if (controller.signal.aborted) return;
      if (res.headersSent) {
        console.error("Aura100 conversation response failed after headers:", error?.code || error?.name || "UnknownError");
        return res.end();
      }
      return providerError(res, error, "unexpected");
    }
  });

  app.post("/api/ai/talk/feedback", async (req, res, next) => {
    try {
      const parsed = feedbackRequestSchema.safeParse(req.body);
      if (!parsed.success) return badRequest(res, parsed);

      const data = parsed.data;
      if (await moderateText(data.message)) {
        return res.status(422).json({
          error: "No puedo analizar ese contenido.",
          code: "CONTENT_REVIEW_REQUIRED"
        });
      }

      const result = await generateStructured({
        instructions: feedbackInstructions(data.level),
        input: JSON.stringify({
          partnerMessage: data.partnerMessage,
          message: data.message,
          learnerMessage: data.message
        }),
        schemaName: "aura100_talk_feedback",
        schema: FEEDBACK_SCHEMA,
        maxOutputTokens: 700,
        model: process.env.OPENAI_FEEDBACK_MODEL || undefined
      });

      const lower = data.message.toLowerCase();
      const corrections = (Array.isArray(result.corrections) ? result.corrections : [])
        .filter(item =>
          item?.original
          && item?.corrected
          && item.original.trim().toLowerCase() !== item.corrected.trim().toLowerCase()
          && lower.includes(item.original.trim().toLowerCase())
        )
        .slice(0, 2);

      const feedback = {
        isCorrect: corrections.length === 0,
        corrections,
        naturalAlternative: corrections.length ? "" : String(result.naturalAlternative || ""),
        usefulWords: (Array.isArray(result.usefulWords) ? result.usefulWords : []).slice(0, 2)
      };

      if (await moderateText(JSON.stringify(feedback))) {
        return res.status(502).json({
          error: "El análisis no pudo mostrarse.",
          code: "OUTPUT_BLOCKED"
        });
      }
      return res.json({ feedback });
    } catch (error) {
      return next(error);
    }
  });
}
