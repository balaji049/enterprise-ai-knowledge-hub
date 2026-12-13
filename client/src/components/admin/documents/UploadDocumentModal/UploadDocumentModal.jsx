import { useEffect, useState } from "react";

import { Upload, X } from "lucide-react";

import styles from "./UploadDocumentModal.module.css";

const emptyDocument = {

    name: "",

    file: null

};

export default function UploadDocumentModal({

    document,

    onSave,

    onClose

}) {

    const [saving, setSaving] = useState(false);
    const [form, setForm] = useState(emptyDocument);

    useEffect(() => {

        if (document) {

            setForm({

                ...document,

                file: null

            });

        }

        else {

            setForm(emptyDocument);

        }

    }, [document]);

    const handleChange = (event) => {

        const {

            name,

            value

        } = event.target;

        setForm(previous => ({

            ...previous,

            [name]: value

        }));

    };

    const handleFile = (event) => {

        setForm(previous => ({

            ...previous,

            file: event.target.files[0]

        }));

    };

    const handleSubmit = async (event) => {

        event.preventDefault();

        if (saving || !form.file || !form.name.trim()) return;
        if (form.file.size > 20 * 1024 * 1024) {
            window.alert("Choose a file up to 20 MB.");
            return;
        }
        setSaving(true);
        try {
            await onSave(form);
        } finally {
            setSaving(false);
        }

    };

    return (

        <div className={styles.overlay}>

            <div className={styles.modal}>

                <div className={styles.header}>

                    <h2>

                        {

                            document

                                ? "Edit Document"

                                : "Upload Document"

                        }

                    </h2>

                    <button onClick={onClose}>

                        <X size={20}/>

                    </button>

                </div>

                <form

                    className={styles.form}

                    onSubmit={handleSubmit}

                >

                    <input

                        name="name"

                        placeholder="Document Name"

                        value={form.name}

                        onChange={handleChange}

                        required

                    />

                    <label

                        className={styles.uploadBox}

                    >

                        <Upload size={24}/>

                        <span>

                            {

                                form.file

                                    ?

                                    form.file.name

                                    :

                                    "Choose PDF or DOCX (up to 20 MB)"

                            }

                        </span>

                        <input

                            type="file"

                            accept=".pdf,.docx"

                            hidden

                            onChange={handleFile}

                        />

                    </label>

                    <div className={styles.footer}>

                        <button

                            type="button"

                            className={styles.cancel}

                            onClick={onClose}

                        >

                            Cancel

                        </button>

                        <button

                            type="submit"
                            disabled={saving || !form.file || !form.name.trim()}

                            className={styles.upload}

                        >

                            {saving ? "Indexing…" : "Upload"}

                        </button>

                    </div>

                </form>

            </div>

        </div>

    );

}
