import uuid


class TextSplitter:
    def __init__(self, chunk_size=1200, overlap=200):
        if not 0 <= overlap < chunk_size:
            raise ValueError("Overlap must be non-negative and smaller than chunk size")
        self.chunk_size = chunk_size
        self.overlap = overlap

    def split(self, pages, metadata):
        chunks = []
        step = self.chunk_size - self.overlap
        for page in pages:
            text = page["text"].strip()
            for start in range(0, len(text), step):
                end = start + self.chunk_size
                passage = text[start:end].strip()
                if passage:
                    chunks.append({
                        **metadata,
                        "chunk_id": str(uuid.uuid4()),
                        "page": page["page"],
                        "text": passage,
                    })
                if end >= len(text):
                    break
        return chunks
