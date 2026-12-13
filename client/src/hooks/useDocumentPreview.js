import { useEffect, useRef, useState } from "react";
import { preparePreview } from "../services/document.service";

export default function useDocumentPreview() {
    const [selected, setSelected] = useState(null);
    const request = useRef(0);

    useEffect(() => () => {
        if (selected?.fileUrl) URL.revokeObjectURL(selected.fileUrl);
    }, [selected]);

    useEffect(() => () => { request.current += 1; }, []);

    async function preview(item) {
        const id = ++request.current;
        if (!item) return setSelected(null);
        try {
            const doc = await preparePreview(item);
            if (request.current === id) setSelected(doc);
            else if (doc.fileUrl) URL.revokeObjectURL(doc.fileUrl);
        } catch {
            if (request.current === id) window.alert("Preview unavailable. Try downloading this file.");
        }
    }
    return [selected, preview];
}
