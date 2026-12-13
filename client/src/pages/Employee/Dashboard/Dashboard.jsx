import { useEffect, useState } from "react";
import { useNavigate } from "react-router-dom";
import { useAuth } from "../../../context/AuthContext";
import DashboardHome from "../../../components/dashboard/DashboardHome";
import { getDashboard } from "../../../services/employeeDashboard.service";

export default function Dashboard() {
    const { user } = useAuth();
    const navigate = useNavigate();
    const [data, setData] = useState(null);
    const [error, setError] = useState(false);
    const [reload, setReload] = useState(0);

    useEffect(() => {
        let active = true;
        setError(false);
        getDashboard().then(result => {
            if (active) setData(result);
        }).catch(() => {
            if (active) setError(true);
        });
        return () => { active = false; };
    }, [reload]);

    const refresh = () => setReload(n => n + 1);
    if (error) return <div role="alert">
        Could not load your dashboard. <button onClick={refresh}>Retry</button>
    </div>;
    if (!data) return <div role="status">Loading dashboard…</div>;

    return (
        <DashboardHome
            user={user} stats={data.stats} recentDocuments={data.recentDocuments}
            recentChats={data.recentChats} announcements={data.announcements}
            activities={data.activities} loading={false} onRefresh={refresh}
            onOpenChat={chat => navigate("/employee/chat?conversation=" + chat.id)}
            onOpenDocument={doc => navigate("/employee/documents?search=" + encodeURIComponent(doc.name))}
            onAction={action => navigate("/employee/" + action.id)}
        />
    );
}
