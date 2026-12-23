// Agents update their own availability for new delivery assignments.
import { z } from 'zod';

const availabilitySchema = z.object({
  isAvailable: z.boolean(),
});

export async function updateOwnAvailability(req, res, next) {
  try {
    const parsed = availabilitySchema.safeParse(req.body);
    if (!parsed.success) {
      return res.status(400).json({
        success: false,
        message: 'isAvailable must be a boolean',
      });
    }

    req.user.isAvailable = parsed.data.isAvailable;
    await req.user.save();

    return res.json({
      success: true,
      message: 'Availability updated',
      isAvailable: req.user.isAvailable,
    });
  } catch (error) {
    return next(error);
  }
}
