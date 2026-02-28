
import os
import json
import requests
from flask import Flask, request, jsonify
from flask_cors import CORS
import chromadb
from chromadb.utils import embedding_functions
from duckduckgo_search import DDGS

app = Flask(__name__)
CORS(app)  # Allow cross-origin requests from the frontend

# --- Configuration ---
OLLAMA_URL = "http://localhost:11434/api/generate"
MODEL_NAME = "llama3"  # Adjust based on what user has pulled
CHROMA_PATH = "./chroma_db"

# --- Initialize ChromaDB ---
chroma_client = chromadb.PersistentClient(path=CHROMA_PATH)
# Use a simple embedding function or rely on default (all-MiniLM-L6-v2)
collection = chroma_client.get_or_create_collection(name="robot_memory")

# --- Helper Functions ---

# Fallback responses when Ollama is not available
FALLBACK_RESPONSES = {
    "hello": "Hey there, human! Ready to have some fun?",
    "hi": "Hi! I'm your friendly robot assistant. Try saying 'play game'!",
    "how are you": "I'm running at optimal efficiency! Thanks for asking.",
    "what can you do": "I can chat, play games, and search the web! Try 'play game' or 'search for cats'.",
    "play game": "Starting the T-Rex game! Get ready to jump!",
    "game": "Want to play? Just say 'play game' or 'dino'!",
    "help": "Try: 'play game', 'search for [topic]', or just chat with me!",
    "default": "Beep boop! I'm in fallback mode. Ollama isn't running, but I can still play games!"
}

def get_fallback_response(prompt):
    """Get a fallback response when Ollama is unavailable."""
    prompt_lower = prompt.lower()
    for key, response in FALLBACK_RESPONSES.items():
        if key in prompt_lower:
            return response
    return FALLBACK_RESPONSES["default"]

def query_ollama(prompt, context=""):
    """Sends a prompt against the local Ollama instance with fallback."""
    full_prompt = f"""
    You are a sarcastic, nerdy, and charismatic robot assistant. 
    You exist inside a computer screen.
    
    Context from memory: {context}
    
    User: {prompt}
    
    Response (keep it short, under 2 sentences, and fun):
    """
    
    try:
        response = requests.post(OLLAMA_URL, json={
            "model": MODEL_NAME,
            "prompt": full_prompt,
            "stream": False
        }, timeout=5)
        response.raise_for_status()
        return response.json().get("response", "I'm having a bit of a brain fart. (Ollama Error)")
    except Exception as e:
        print(f"Ollama not available, using fallback: {e}")
        return get_fallback_response(prompt)

def search_web(query):
    """Searches DuckDuckGo for live info."""
    try:
        with DDGS() as ddgs:
            results = list(ddgs.text(query, max_results=3))
            if not results:
                return "No results found on the interwebs."
            return "\n".join([f"{r['title']}: {r['body']}" for r in results])
    except Exception as e:
        return f"Search offline: {str(e)}"

# --- API Endpoints ---

@app.route('/chat', methods=['POST'])
def chat():
    data = request.json
    user_input = data.get('message', '')
    
    # Simple keyword intent detection for "Search"
    if "search for" in user_input.lower() or "look up" in user_input.lower():
        search_query = user_input.replace("search for", "").replace("look up", "")
        web_context = search_web(search_query)
        response_text = query_ollama(user_input, context=f"Web Search Results: {web_context}")
        return jsonify({"reply": response_text, "action": "think"})
    
    # RAG Retrieval
    results = collection.query(query_texts=[user_input], n_results=1)
    memory_context = results['documents'][0][0] if results['documents'] and results['documents'][0] else "No specific memories."
    
    response_text = query_ollama(user_input, context=memory_context)
    
    return jsonify({"reply": response_text})

@app.route('/memorize', methods=['POST'])
def memorize():
    data = request.json
    text = data.get('text', '')
    if not text:
        return jsonify({"status": "error", "message": "No text provided"}), 400
    
    # Save to Chroma
    # We use a simple ID generation strategy (timestamp or hash)
    import time
    doc_id = str(time.time())
    collection.add(documents=[text], ids=[doc_id])
    
    return jsonify({"status": "success", "message": "Memory stored."})

@app.route('/status', methods=['GET'])
def status():
    return jsonify({"status": "online", "model": MODEL_NAME})

if __name__ == '__main__':
    print("🤖 Robot Backend Online on port 5000")
    app.run(port=5000, debug=True)
