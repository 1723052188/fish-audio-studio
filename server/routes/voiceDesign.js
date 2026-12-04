import { Router } from 'express';
import { ApiError, fishFetchJson, resolveApiKey } from '../lib/fishClient.js';

const router = Router();

/**
 * POST /api/voice-design
 * Proxies POST https://api.fish.audio/v1/voice-design with header `model: voice-design-1`.
 * Strictly whitelists documented fields because Fish Audio enforces additionalProperties: false.
 */
router.post('/', async (req, res, next) => {
  try {
    const apiKey = resolveApiKey(req);
    const input = req.body || {};

    const instruction = String(input.instruction || '').trim();
    if (!instruction) {
      throw new ApiError(400, '请输入声音描述提示词 (instruction)');
    }
    if (instruction.length > 2000) {
      throw new ApiError(400, '声音描述不能超过 2000 个字符');
    }

    const body = { instruction };

    if (typeof input.reference_text === 'string' && input.reference_text.trim()) {
      body.reference_text = input.reference_text.trim().slice(0, 150);
    }
    if (typeof input.language === 'string' && input.language.trim() && input.language.trim() !== 'auto') {
      body.language = input.language.trim();
    }
    if (input.n !== undefined && input.n !== null) {
      body.n = Math.min(4, Math.max(1, Math.round(Number(input.n))));
    }
    if (input.speed !== undefined && input.speed !== null) {
      const spd = Number(input.speed);
      if (spd > 0 && spd <= 3) body.speed = spd;
    }
    if (input.num_step !== undefined && input.num_step !== null) {
      body.num_step = Math.min(128, Math.max(1, Math.round(Number(input.num_step))));
    }
    if (input.guidance_scale !== undefined && input.guidance_scale !== null) {
      const gs = Number(input.guidance_scale);
      if (gs >= 0) body.guidance_scale = gs;
    }
    if (input.instruct_guidance_scale !== undefined && input.instruct_guidance_scale !== null) {
      const igs = Number(input.instruct_guidance_scale);
      if (igs >= 0) body.instruct_guidance_scale = igs;
    }
    if (input.seed !== undefined && input.seed !== null && input.seed !== '') {
      const seed = Number(input.seed);
      if (Number.isInteger(seed)) body.seed = seed;
    }

    const data = await fishFetchJson('/v1/voice-design', {
      apiKey,
      method: 'POST',
      headers: {
        model: 'voice-design-1',
      },
      body,
    });

    res.json(data);
  } catch (err) {
    next(err);
  }
});

export default router;
