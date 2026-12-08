// Field allowlists and validators for administrator write operations.
// Only the keys named here are ever copied from req.body into a database update.

const emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
const phonePattern = /^\d{10}$/;

const rules = {
  name: value => typeof value === 'string' && value.trim().length >= 2 && value.trim().length <= 80
    ? { value: value.trim() } : { error: 'Name must be 2 to 80 characters' },
  email: value => typeof value === 'string' && emailPattern.test(value.trim()) && value.trim().length <= 120
    ? { value: value.trim().toLowerCase() } : { error: 'A valid email address is required' },
  phone: value => typeof value === 'string' && phonePattern.test(value.trim())
    ? { value: value.trim() } : { error: 'Phone must have exactly 10 digits' },
  specialization: value => typeof value === 'string' && value.trim().length >= 2 && value.trim().length <= 80
    ? { value: value.trim() } : { error: 'Specialization must be 2 to 80 characters' },
  consultationFee: value => {
    const fee = typeof value === 'string' && value.trim() !== '' ? Number(value) : value;
    return Number.isInteger(fee) && fee >= 100 && fee <= 5000
      ? { value: fee } : { error: 'Consultation fee must be a whole number between ₹100 and ₹5000' };
  },
  isAvailable: value => typeof value === 'boolean' ? { value } : { error: 'isAvailable must be true or false' },
  password: value => typeof value === 'string' && value.length >= 8 && value.length <= 128
    ? { value } : { error: 'Password must be 8 to 128 characters' },
};

/**
 * Validate the allowed fields of a request body.
 * required: fields that must be present. optional: fields that may be present.
 * Unknown keys are ignored, so role, isActive, doctorProfileId etc. can never be injected.
 */
export function pickValid(body, { required = [], optional = [] }) {
  const source = body && typeof body === 'object' ? body : {};
  const values = {};
  const errors = [];
  for (const field of [...required, ...optional]) {
    if (source[field] === undefined) {
      if (required.includes(field)) errors.push(`${field} is required`);
      continue;
    }
    const result = rules[field](source[field]);
    if (result.error) errors.push(result.error);
    else values[field] = result.value;
  }
  return { values, errors };
}

export function passwordsMatch(body) {
  return typeof body?.confirmPassword === 'string' && body.confirmPassword === body.password;
}

export const badRequest = (res, errors) => res.status(400).json({ success: false, message: Array.isArray(errors) ? errors.join('; ') : errors });

export const escapeRegex = text => text.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

// Safe user projection: never includes the password hash.
export const safeUserFields = 'name email phone role isActive doctorProfileId createdAt updatedAt';
