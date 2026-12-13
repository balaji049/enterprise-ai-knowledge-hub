import useDocumentPreview from "../../../hooks/useDocumentPreview";
import { useEffect, useMemo, useState } from "react";

import DocumentsHome from "../../../components/admin/documents/DocumentsHome/DocumentsHome";
import * as documentService from "../../../services/document.service";

export default function Documents() {

    const [search, setSearch] = useState("");

    const [status, setStatus] = useState("All");

    const [fileType, setFileType] = useState("All");

    const [documents, setDocuments] = useState([]);

    const [stats, setStats] = useState({

        total: 0,

        indexed: 0,

        processing: 0,

        failed: 0,

        storage: 0

    });

    const [selectedDocument, setSelectedDocument] = useDocumentPreview();

    const [showModal, setShowModal] = useState(false);

    const [loading, setLoading] = useState(true);

    useEffect(() => {

        loadDocuments();

    }, []);

    const loadDocuments = async () => {

        setLoading(true);

        try {

            const [

                documents,

                statistics

            ] = await Promise.all([

                documentService.getDocuments(),

                documentService.getDocumentStats()

            ]);

            setDocuments(documents);

            setStats(statistics);

        } catch (error) {

            window.alert(error.response?.data?.message || "Document request failed");

        } finally {

            setLoading(false);

        }

    };

    const filteredDocuments = useMemo(() => {

        return documents.filter(document =>

            (document.originalName || document.name)
                ?.toLowerCase()
                .includes(search.toLowerCase())

        );

    }, [documents, search]);

    const handleUpload = () => {

        setSelectedDocument(null);

        setShowModal(true);

    };

    const handlePreview = (document) => {

        documentService.getDocument(document._id)

            .then(setSelectedDocument)

            .catch(() => window.alert("Could not open this document."));

    };

    const handleClosePreview = () => {

        setSelectedDocument(null);

    };

    const handleDownload = documentService.downloadDocument;

    const handleDelete = async (document) => {

        try {

            await documentService.deleteDocument(

                document._id

            );

            await loadDocuments();

        } catch (error) {

            window.alert(error.response?.data?.message || "Document request failed");

        }

    };

    const handleSave = async (document) => {

        try {



            await documentService.uploadDocument(document);

            await loadDocuments();

            setShowModal(false);

        } catch (error) {


            await loadDocuments();
            alert(

                error.response?.data?.message ||

                "Upload failed"

            );

        }

    };

    return(

        <DocumentsHome

            documents={filteredDocuments}

            stats={stats}

            loading={loading}

            search={search}

            status={status}

            fileType={fileType}

            showModal={showModal}

            selectedDocument={selectedDocument}

            onSearch={setSearch}

            onStatusChange={setStatus}

            onFileTypeChange={setFileType}

            onUpload={handleUpload}

            onPreview={handlePreview}

            onDownload={handleDownload}

            onDelete={handleDelete}

            onSave={handleSave}

            onClosePreview={handleClosePreview}

            onClose={()=>setShowModal(false)}

        />

    );

}
