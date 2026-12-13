import { useEffect, useState } from "react";
import DocumentsHome from "../../../components/documents/DocumentsHome";
import { getDocuments, downloadDocument } from "../../../services/document.service";
import useDocumentPreview from "../../../hooks/useDocumentPreview";

export default function Documents() {
    const [documents, setDocuments] = useState([]);
    const [state, setState] = useState("loading");
    const [search, setSearch] = useState(() => new URLSearchParams(window.location.search).get("search") || "");
    const [selected, preview] = useDocumentPreview();
    const [reload, setReload] = useState(0);

    useEffect(() => {
        let active = true;
        setState("loading");
        getDocuments().then(items => {
            if (!active) return;
            const rows = items.map(doc => ({
                ...doc, title: doc.name, size: doc.fileSize,
                fileType: doc.originalName.split(".").pop().toUpperCase()
            })).sort((a, b) => new Date(b.createdAt) - new Date(a.createdAt));
            setDocuments(rows);
            setState("ready");
        }).catch(() => {
            if (active) setState("error");
        });
        return () => { active = false; };
    }, [reload]);

    const refresh = () => setReload(n => n + 1);
    if (state === "loading") return <div role="status">Loading documents…</div>;
    if (state === "error") return <div role="alert">
        Could not load documents. <button onClick={refresh}>Retry</button>
    </div>;

    const visible = documents.filter(doc =>
        (doc.name + " " + doc.originalName).toLowerCase().includes(search.trim().toLowerCase()));
    return <DocumentsHome
        documents={visible} selectedDocument={selected}
        search={search} onSearch={setSearch} onRefresh={refresh}
        canUpload={false} canRename={false} canDelete={false}
        onPreview={preview} onDownload={downloadDocument} onClosePreview={() => preview(null)}
    />;
}
