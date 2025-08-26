# OpenAI Files API and Vector Search Guide

This guide covers how to use the OpenAI Files API for document upload, management, and vector search capabilities to build document-based Q&A and search systems.

## Overview

OpenAI provides several APIs for working with documents and vector search:
- **Files API**: Upload, manage, and delete files
- **Embeddings API**: Generate vector representations of text
- **Vector Stores**: Managed vector search with automatic chunking and indexing
- **Assistants API**: File-based Q&A with `file_search` tool

## Files API

### Supported Formats and Limits

**Supported File Types:**
- Text: `.txt`, `.md`
- Documents: `.pdf`, `.docx`, `.pptx`
- Data: `.csv`, `.jsonl`
- Images: `.jpeg`, `.png` (for vision models)

**File Limits:**
- Maximum file size: 512 MB
- Text files: 2 million tokens per file
- Images: 20 MB each
- Spreadsheets: ~50 MB depending on complexity

**Usage Limits:**
- 20 files per GPT (lifetime)
- 80 uploads per 3 hours
- 10 GB per end user
- 100 GB per organization

### File Upload and Management

#### Upload Files

```python
from openai import OpenAI

client = OpenAI(api_key="your-api-key")

# Upload for embeddings/vector search
file_response = client.files.create(
    file=open("document.pdf", "rb"),
    purpose="user_data"  # or "embeddings", "assistants"
)

file_id = file_response.id
print(f"File uploaded: {file_id}")
```

```javascript
import OpenAI from "openai";
import fs from "fs";

const openai = new OpenAI({
  apiKey: process.env.OPENAI_API_KEY
});

// Upload file
const file = await openai.files.create({
  file: fs.createReadStream("document.pdf"),
  purpose: "user_data"
});

console.log(`File uploaded: ${file.id}`);
```

```go
package main

import (
    "context"
    "fmt"
    "os"
    openai "github.com/sashabaranov/go-openai"
)

func uploadFile() {
    client := openai.NewClient(os.Getenv("OPENAI_API_KEY"))
    
    file, err := os.Open("document.pdf")
    if err != nil {
        panic(err)
    }
    defer file.Close()
    
    resp, err := client.CreateFile(context.Background(), openai.FileRequest{
        FileName: "document.pdf",
        File:     file,
        Purpose:  "user_data",
    })
    if err != nil {
        panic(err)
    }
    
    fmt.Printf("File uploaded: %s\n", resp.ID)
}
```

#### List Files

```python
# List all files
files = client.files.list()
for file in files.data:
    print(f"ID: {file.id}, Name: {file.filename}, Size: {file.bytes}")
```

#### Retrieve File Info

```python
# Get file metadata
file_info = client.files.retrieve(file_id)
print(f"File: {file_info.filename}, Created: {file_info.created_at}")
```

#### Delete Files

```python
# Delete a file
client.files.delete(file_id)
print(f"File {file_id} deleted")
```

## Embeddings API

### Generate Embeddings

```python
def create_embeddings(texts):
    """Create embeddings for a list of texts"""
    response = client.embeddings.create(
        model="text-embedding-3-small",  # or "text-embedding-3-large"
        input=texts
    )
    
    embeddings = [data.embedding for data in response.data]
    return embeddings

# Example usage
texts = [
    "This is the first document chunk.",
    "This is the second document chunk.",
    "This is the third document chunk."
]

embeddings = create_embeddings(texts)
print(f"Generated {len(embeddings)} embeddings")
```

### Batch Processing

```python
import tiktoken

def chunk_text(text, max_tokens=500, overlap_tokens=50):
    """Chunk text into smaller pieces with overlap"""
    encoding = tiktoken.encoding_for_model("gpt-4")
    tokens = encoding.encode(text)
    
    chunks = []
    start = 0
    
    while start < len(tokens):
        end = start + max_tokens
        chunk_tokens = tokens[start:end]
        chunk_text = encoding.decode(chunk_tokens)
        chunks.append(chunk_text)
        
        if end >= len(tokens):
            break
            
        start = end - overlap_tokens
    
    return chunks

def process_document(file_path):
    """Process a document into embeddings"""
    with open(file_path, 'r') as file:
        content = file.read()
    
    # Chunk the document
    chunks = chunk_text(content)
    
    # Create embeddings
    embeddings = create_embeddings(chunks)
    
    return list(zip(chunks, embeddings))
```

## Vector Stores (Managed)

### Using Vector Stores with Assistants

```python
# Create a vector store
vector_store = client.beta.vector_stores.create(
    name="Document Knowledge Base"
)

# Upload files to vector store
file_paths = ["doc1.pdf", "doc2.pdf", "doc3.pdf"]
file_streams = [open(path, "rb") for path in file_paths]

# Batch upload
file_batch = client.beta.vector_stores.file_batches.upload_and_poll(
    vector_store_id=vector_store.id,
    files=file_streams
)

print(f"Vector store created: {vector_store.id}")
print(f"Files processed: {file_batch.file_counts}")
```

### Create Assistant with File Search

```python
# Create assistant with file search capability
assistant = client.beta.assistants.create(
    name="Document Q&A Assistant",
    instructions="You are a helpful assistant that can search through uploaded documents to answer questions.",
    model="gpt-4-turbo",
    tools=[{"type": "file_search"}],
    tool_resources={
        "file_search": {
            "vector_store_ids": [vector_store.id]
        }
    }
)

print(f"Assistant created: {assistant.id}")
```

### Chat with Document Search

```python
def chat_with_documents(assistant_id, user_message):
    # Create a thread
    thread = client.beta.threads.create()
    
    # Add message
    message = client.beta.threads.messages.create(
        thread_id=thread.id,
        role="user",
        content=user_message
    )
    
    # Run the assistant
    run = client.beta.threads.runs.create_and_poll(
        thread_id=thread.id,
        assistant_id=assistant_id
    )
    
    # Get response
    messages = client.beta.threads.messages.list(thread_id=thread.id)
    latest_message = messages.data[0]
    
    return latest_message.content[0].text.value

# Example usage
response = chat_with_documents(
    assistant.id, 
    "What are the main findings in the uploaded documents?"
)
print(response)
```

## External Vector Database Integration

### Using Pinecone

```python
import pinecone
from pinecone import Pinecone

# Initialize Pinecone
pc = Pinecone(api_key="your-pinecone-api-key")

# Create/connect to index
index_name = "document-search"
if index_name not in pc.list_indexes().names():
    pc.create_index(
        name=index_name,
        dimension=1536,  # text-embedding-3-small dimension
        metric="cosine"
    )

index = pc.Index(index_name)

def store_document_embeddings(document_chunks, embeddings, metadata_list):
    """Store document embeddings in Pinecone"""
    vectors = []
    
    for i, (chunk, embedding, metadata) in enumerate(zip(document_chunks, embeddings, metadata_list)):
        vectors.append({
            "id": f"chunk-{i}",
            "values": embedding,
            "metadata": {
                "text": chunk,
                "source": metadata.get("source", "unknown"),
                "page": metadata.get("page", 0)
            }
        })
    
    # Upsert vectors
    index.upsert(vectors=vectors)
    print(f"Stored {len(vectors)} vectors")

def search_documents(query, top_k=5):
    """Search documents using vector similarity"""
    # Get query embedding
    query_embedding = create_embeddings([query])[0]
    
    # Search
    results = index.query(
        vector=query_embedding,
        top_k=top_k,
        include_metadata=True
    )
    
    return [(match.metadata["text"], match.score) for match in results.matches]

# Example usage
chunks_and_embeddings = process_document("document.pdf")
chunks = [item[0] for item in chunks_and_embeddings]
embeddings = [item[1] for item in chunks_and_embeddings]
metadata = [{"source": "document.pdf", "page": i} for i in range(len(chunks))]

store_document_embeddings(chunks, embeddings, metadata)

# Search
results = search_documents("What are the key findings?")
for text, score in results:
    print(f"Score: {score:.3f} - {text[:100]}...")
```

### Using Weaviate

```python
import weaviate
import weaviate.classes as wvc

# Initialize Weaviate client
client = weaviate.Client("http://localhost:8080")

# Create schema
class_obj = {
    "class": "Document",
    "vectorizer": "none",  # We'll provide our own vectors
    "properties": [
        {"name": "text", "dataType": ["text"]},
        {"name": "source", "dataType": ["string"]},
        {"name": "page", "dataType": ["int"]}
    ]
}

if not client.schema.exists("Document"):
    client.schema.create_class(class_obj)

def store_in_weaviate(chunks, embeddings, metadata_list):
    """Store document chunks in Weaviate"""
    with client.batch as batch:
        for chunk, embedding, metadata in zip(chunks, embeddings, metadata_list):
            batch.add_data_object(
                data_object={
                    "text": chunk,
                    "source": metadata["source"],
                    "page": metadata["page"]
                },
                class_name="Document",
                vector=embedding
            )
    
    print(f"Stored {len(chunks)} documents in Weaviate")

def search_weaviate(query, limit=5):
    """Search documents in Weaviate"""
    query_embedding = create_embeddings([query])[0]
    
    result = client.query.get("Document", ["text", "source", "page"]) \
        .with_near_vector({"vector": query_embedding}) \
        .with_limit(limit) \
        .with_additional(["distance"]) \
        .do()
    
    return result["data"]["Get"]["Document"]
```

## Best Practices

### Document Preprocessing

```python
import re
from pathlib import Path

def preprocess_text(text):
    """Clean and preprocess text before embedding"""
    # Remove extra whitespace
    text = re.sub(r'\s+', ' ', text)
    
    # Remove special characters that might interfere
    text = re.sub(r'[^\w\s.,!?;:-]', '', text)
    
    # Normalize quotes
    text = text.replace('"', '"').replace('"', '"')
    text = text.replace(''', "'").replace(''', "'")
    
    return text.strip()

def extract_pdf_text(file_path):
    """Extract text from PDF (requires PyPDF2 or similar)"""
    import PyPDF2
    
    text = ""
    with open(file_path, 'rb') as file:
        pdf_reader = PyPDF2.PdfReader(file)
        for page_num, page in enumerate(pdf_reader.pages):
            page_text = page.extract_text()
            preprocessed_text = preprocess_text(page_text)
            text += f"\n\n--- Page {page_num + 1} ---\n{preprocessed_text}"
    
    return text
```

### Smart Chunking

```python
def smart_chunk(text, max_tokens=500, overlap_tokens=50):
    """Chunk text intelligently at sentence boundaries"""
    import nltk
    nltk.download('punkt', quiet=True)
    
    sentences = nltk.sent_tokenize(text)
    encoding = tiktoken.encoding_for_model("gpt-4")
    
    chunks = []
    current_chunk = ""
    current_tokens = 0
    
    for sentence in sentences:
        sentence_tokens = len(encoding.encode(sentence))
        
        if current_tokens + sentence_tokens > max_tokens and current_chunk:
            chunks.append(current_chunk.strip())
            
            # Handle overlap
            if overlap_tokens > 0:
                overlap_text = current_chunk.split()[-overlap_tokens:]
                current_chunk = " ".join(overlap_text) + " " + sentence
                current_tokens = len(encoding.encode(current_chunk))
            else:
                current_chunk = sentence
                current_tokens = sentence_tokens
        else:
            current_chunk += " " + sentence
            current_tokens += sentence_tokens
    
    if current_chunk.strip():
        chunks.append(current_chunk.strip())
    
    return chunks
```

### Cost Optimization

```python
def estimate_embedding_cost(texts, model="text-embedding-3-small"):
    """Estimate cost for embedding generation"""
    encoding = tiktoken.encoding_for_model("gpt-4")
    
    total_tokens = sum(len(encoding.encode(text)) for text in texts)
    
    # Pricing (as of 2024)
    prices = {
        "text-embedding-3-small": 0.00002,  # per 1K tokens
        "text-embedding-3-large": 0.00013,  # per 1K tokens
        "text-embedding-ada-002": 0.00010   # per 1K tokens
    }
    
    cost_per_1k = prices.get(model, 0.00002)
    estimated_cost = (total_tokens / 1000) * cost_per_1k
    
    return {
        "total_tokens": total_tokens,
        "estimated_cost_usd": estimated_cost,
        "model": model
    }

# Example
texts = ["Sample text 1", "Sample text 2"]
cost_info = estimate_embedding_cost(texts)
print(f"Estimated cost: ${cost_info['estimated_cost_usd']:.4f}")
```

## Error Handling and Retry Logic

```python
import time
import random
from openai import OpenAI, RateLimitError, APIError

def create_embeddings_with_retry(texts, max_retries=3):
    """Create embeddings with retry logic"""
    for attempt in range(max_retries):
        try:
            response = client.embeddings.create(
                model="text-embedding-3-small",
                input=texts
            )
            return [data.embedding for data in response.data]
            
        except RateLimitError:
            wait_time = (2 ** attempt) + random.uniform(0, 1)
            print(f"Rate limited. Waiting {wait_time:.2f} seconds...")
            time.sleep(wait_time)
            
        except APIError as e:
            if attempt == max_retries - 1:
                raise e
            print(f"API error: {e}. Retrying in {2 ** attempt} seconds...")
            time.sleep(2 ** attempt)
    
    raise Exception(f"Failed after {max_retries} attempts")

def batch_process_embeddings(texts, batch_size=100):
    """Process embeddings in batches to avoid rate limits"""
    all_embeddings = []
    
    for i in range(0, len(texts), batch_size):
        batch = texts[i:i + batch_size]
        print(f"Processing batch {i // batch_size + 1}/{(len(texts) + batch_size - 1) // batch_size}")
        
        embeddings = create_embeddings_with_retry(batch)
        all_embeddings.extend(embeddings)
        
        # Small delay between batches
        if i + batch_size < len(texts):
            time.sleep(1)
    
    return all_embeddings
```

## Pricing Overview

**Files API Storage:**
- Vector Store: $0.10 per GB per day (first 1 GB free)
- File storage: Included in vector store pricing

**Embeddings API:**
- text-embedding-3-small: $0.00002 per 1K tokens
- text-embedding-3-large: $0.00013 per 1K tokens
- text-embedding-ada-002: $0.00010 per 1K tokens

**Assistants API:**
- File search tool calls: Varies by model (e.g., GPT-4: ~$0.03 per 1K tokens)

**Rate Limits:**
- File uploads: 30 requests/second
- Embeddings: 3,000 RPM (requests per minute)
- Vector store operations: 60 RPM

## Complete Example: Document Q&A System

```python
import os
from openai import OpenAI
from pathlib import Path

class DocumentQASystem:
    def __init__(self, api_key):
        self.client = OpenAI(api_key=api_key)
        self.vector_store = None
        self.assistant = None
    
    def setup_vector_store(self, name="Document Knowledge Base"):
        """Create a vector store for documents"""
        self.vector_store = self.client.beta.vector_stores.create(name=name)
        print(f"Vector store created: {self.vector_store.id}")
    
    def upload_documents(self, file_paths):
        """Upload multiple documents to the vector store"""
        if not self.vector_store:
            self.setup_vector_store()
        
        file_streams = [open(path, "rb") for path in file_paths]
        
        try:
            file_batch = self.client.beta.vector_stores.file_batches.upload_and_poll(
                vector_store_id=self.vector_store.id,
                files=file_streams
            )
            
            print(f"Uploaded {len(file_paths)} documents")
            print(f"File processing status: {file_batch.file_counts}")
            
        finally:
            # Close all file streams
            for stream in file_streams:
                stream.close()
    
    def create_assistant(self, name="Document Q&A Assistant"):
        """Create an assistant with file search capability"""
        if not self.vector_store:
            raise ValueError("Vector store must be created first")
        
        self.assistant = self.client.beta.assistants.create(
            name=name,
            instructions="You are a helpful assistant that searches through uploaded documents to answer questions. Always cite the specific documents or sections you're referencing.",
            model="gpt-4-turbo",
            tools=[{"type": "file_search"}],
            tool_resources={
                "file_search": {
                    "vector_store_ids": [self.vector_store.id]
                }
            }
        )
        
        print(f"Assistant created: {self.assistant.id}")
    
    def ask_question(self, question):
        """Ask a question and get an answer based on uploaded documents"""
        if not self.assistant:
            raise ValueError("Assistant must be created first")
        
        # Create a thread for this conversation
        thread = self.client.beta.threads.create()
        
        # Add the user's question
        self.client.beta.threads.messages.create(
            thread_id=thread.id,
            role="user",
            content=question
        )
        
        # Run the assistant
        run = self.client.beta.threads.runs.create_and_poll(
            thread_id=thread.id,
            assistant_id=self.assistant.id
        )
        
        # Get the response
        messages = self.client.beta.threads.messages.list(thread_id=thread.id)
        latest_message = messages.data[0]
        
        return latest_message.content[0].text.value

# Example usage
if __name__ == "__main__":
    qa_system = DocumentQASystem(os.getenv("OPENAI_API_KEY"))
    
    # Upload documents
    document_paths = [
        "annual_report.pdf",
        "product_manual.pdf",
        "meeting_notes.docx"
    ]
    
    qa_system.upload_documents(document_paths)
    qa_system.create_assistant()
    
    # Ask questions
    questions = [
        "What were the key financial highlights this year?",
        "How do I configure the advanced settings?",
        "What were the main decisions from the last meeting?"
    ]
    
    for question in questions:
        print(f"\nQ: {question}")
        answer = qa_system.ask_question(question)
        print(f"A: {answer}")
```

## Resources

- [OpenAI Files API Documentation](https://platform.openai.com/docs/api-reference/files)
- [OpenAI Embeddings API Documentation](https://platform.openai.com/docs/api-reference/embeddings)
- [OpenAI Assistants API Documentation](https://platform.openai.com/docs/assistants/overview)
- [Vector Stores Documentation](https://platform.openai.com/docs/assistants/tools/file-search)
- [OpenAI Pricing](https://openai.com/api/pricing)