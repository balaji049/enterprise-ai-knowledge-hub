import * as api from "../api/document.api";

export const getDocuments = async () => {

    const response = await api.getDocuments();

    return response.data.data;

};

export const getDocumentStats = async () => {

    const response = await api.getDocumentStats();

    return response.data.data;

};

export const getDocument = async id => {

    const response = await api.getDocument(id);

    return response.data.data;

};

export const uploadDocument = async document => {

    const formData = new FormData();

    formData.append(

        "name",

        document.name

    );

    formData.append(

        "file",

        document.file

    );

    const response = await api.uploadDocument(

        formData

    );

    return response.data.data;

};

export const deleteDocument = async id => {

    await api.deleteDocument(id);

};

export async function preparePreview(item) {
    const isPdf = item.mimeType === "application/pdf" || item.fileType === "PDF";
    if (!isPdf) return item;
    const { data } = await api.fetchDocumentFile(item._id, true);
    return { ...item, fileUrl: URL.createObjectURL(data) };
}

export async function downloadDocument(item) {
    try {
        const { data } = await api.fetchDocumentFile(item._id);
        const link = document.createElement("a");
        link.href = URL.createObjectURL(data);
        link.download = item.originalName || item.fileName || item.name || "document";
        document.body.appendChild(link);
        link.click();
        link.remove();
        setTimeout(() => URL.revokeObjectURL(link.href), 1000);
    } catch {
        window.alert("Unable to download this file. Try again.");
    }
}
