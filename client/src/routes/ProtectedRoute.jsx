import { Navigate } from "react-router-dom";

import { useAuth } from "../context/AuthContext";

export default function ProtectedRoute({

    adminOnly = false,
    children

}) {

    const {

        user,
        isAuthenticated,

        loading

    } = useAuth();

    if (loading) {

        return null;

    }

    if (!isAuthenticated) {

        return <Navigate to="/" replace />;

    }

    if (adminOnly && !["admin", "super_admin"].includes(user?.role)) {
        return <Navigate to="/employee/dashboard" replace />;
    }
    return children;

}
