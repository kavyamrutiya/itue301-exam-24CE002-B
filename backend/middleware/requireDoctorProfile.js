import User from '../models/User.js';

export default async function requireDoctorProfile(req, res, next) {
  try {
    const user = await User.findById(req.user.id).select('role doctorProfileId');
    if (!user || user.role !== 'doctor' || !user.doctorProfileId) {
      return res.status(403).json({ success: false, message: 'Doctor profile is not linked to this account' });
    }
    req.doctorProfileId = user.doctorProfileId;
    next();
  } catch (error) {
    next(error);
  }
}
