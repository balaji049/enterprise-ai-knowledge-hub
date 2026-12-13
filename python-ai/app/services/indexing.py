from app.rag.cleaner import TextCleaner
from app.rag.embedding import EmbeddingModel
from app.rag.loader import DocumentLoader
from app.rag.splitter import TextSplitter
from app.rag.vectorstore import VectorStore


class InvalidDocument(ValueError):
    """The input could not be parsed or contains no extractable text."""


class IndexingService:
    def __init__(self):
        self.splitter = TextSplitter()
        self.vectorstore = VectorStore()

    def index_document(self, metadata, file_path):
        try:
            pages = DocumentLoader.load(file_path)
        except Exception as exc:
            raise InvalidDocument() from exc
        chunks = self.splitter.split(TextCleaner.clean_pages(pages), metadata)
        if not chunks:
            raise InvalidDocument()
        vectors = EmbeddingModel.encode_batch([chunk["text"] for chunk in chunks])
        if len(vectors) != len(chunks):
            raise RuntimeError("Missing embeddings")
        self.vectorstore.add_chunks(chunks, vectors)
        return {"status": "Indexed", "chunks": len(chunks)}
