import bcrypt from "bcryptjs";
import User from "../models/User.js";
import generateToken from "../utils/generateToken.js";
import ApiError from "../utils/ApiError.js";

export async function login(employeeId, password, role, department) {
    if (![employeeId, password, role, department].every(value =>
        typeof value === "string" && value.trim())) {
        throw new ApiError(400, "Employee ID, password, role and department are required");
    }
    const user = await User.findOne({ employeeId: employeeId.trim() }).populate("department");
    if (!user?.isActive || !user.department?.code || user.role !== role ||
        ![user.department.code, user.department.name].some(value =>
            value?.toUpperCase() === department.trim().toUpperCase()) ||
        !(await bcrypt.compare(password, user.password))) {
        throw new ApiError(401, "Invalid sign-in details");
    }
    const profile = user.toObject();
    delete profile.password;
    return { token: generateToken(user), user: profile };
}
