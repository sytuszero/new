import * as webllm from "https://esm.run/@mlc-ai/web-llm";

document.addEventListener('DOMContentLoaded', () => {
    const chatBox = document.getElementById('chat-box');
    const userInput = document.getElementById('user-input');
    const sendBtn = document.getElementById('send-btn');
    const loadBtn = document.getElementById('load-btn');
    const modelSelector = document.getElementById('model-selector');
    const progressContainer = document.getElementById('progress-container');
    const progressText = document.getElementById('progress-text');
    const progressFill = document.getElementById('progress-fill');
    
    // Image elements
    const imageUpload = document.getElementById('image-upload');
    const imagePreviewContainer = document.getElementById('image-preview-container');
    const imagePreview = document.getElementById('image-preview');
    const removeImageBtn = document.getElementById('remove-image-btn');

    let engine = null;
    let messages = [];
    let currentImageBase64 = null;

    // Handle Image Upload Selection
    imageUpload.addEventListener('change', (e) => {
        const file = e.target.files[0];
        if (file) {
            const reader = new FileReader();
            reader.onload = (e) => {
                currentImageBase64 = e.target.result;
                imagePreview.src = currentImageBase64;
                imagePreviewContainer.classList.remove('hidden');
                checkInputs();
            };
            reader.readAsDataURL(file);
        }
    });

    // Remove selected image
    removeImageBtn.addEventListener('click', () => {
        currentImageBase64 = null;
        imagePreview.src = '';
        imageUpload.value = '';
        imagePreviewContainer.classList.add('hidden');
        checkInputs();
    });

    function checkInputs() {
        const textHasContent = userInput.value.trim().length > 0;
        const hasImage = currentImageBase64 !== null;
        if ((textHasContent || hasImage) && engine !== null) {
            sendBtn.disabled = false;
        } else {
            sendBtn.disabled = true;
        }
    }

    // Auto-resize textarea
    userInput.addEventListener('input', function() {
        this.style.height = 'auto';
        this.style.height = (this.scrollHeight) + 'px';
        checkInputs();
    });

    // Handle enter key to send
    userInput.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' && !e.shiftKey) {
            e.preventDefault();
            if (!sendBtn.disabled) sendMsg();
        }
    });

    sendBtn.addEventListener('click', sendMsg);

    loadBtn.addEventListener('click', async () => {
        const selectedModel = modelSelector.value;
        await loadModel(selectedModel);
    });

    function updateProgress(report) {
        progressContainer.classList.remove('hidden');
        progressText.textContent = report.text;
        
        let progress = 0;
        if (report.progress) {
            progress = Math.round(report.progress * 100);
        }
        progressFill.style.width = `${progress}%`;
    }

    async function loadModel(modelId) {
        try {
            loadBtn.disabled = true;
            modelSelector.disabled = true;
            progressContainer.classList.remove('hidden');
            progressText.textContent = "Initializing engine...";
            progressFill.style.width = "0%";

            addMessage("System", `Starting download and initialization for ${modelId}. Please keep the tab open.`, "system");

            // Create engine
            engine = await webllm.CreateMLCEngine(modelId, {
                initProgressCallback: updateProgress
            });
            
            progressText.textContent = "Model loaded successfully! Ready to chat.";
            progressFill.style.width = "100%";
            setTimeout(() => {
                progressContainer.classList.add('hidden');
            }, 3000);

            // Enable inputs
            userInput.disabled = false;
            userInput.placeholder = "Message local AI...";
            userInput.focus();
            
            // System prompt
            messages = [
                { role: "system", content: "You are a helpful, smart AI assistant running locally on the user's device." }
            ];

            addMessage("System", `Model loaded! Running completely locally on your device.`, "system");

        } catch (error) {
            console.error("Error loading model:", error);
            progressText.textContent = "Error loading model. See console.";
            progressFill.style.backgroundColor = "#ef4444"; 
            addMessage("System", `Error loading model: ${error.message}`, "system");
            loadBtn.disabled = false;
            modelSelector.disabled = false;
        }
    }

    async function sendMsg() {
        const text = userInput.value.trim();
        if ((!text && !currentImageBase64) || !engine) return;

        // Save image ref and clear UI
        const sentImage = currentImageBase64;
        
        // UI Updates
        userInput.value = '';
        userInput.style.height = 'auto';
        sendBtn.disabled = true;
        
        // Clear image selection
        currentImageBase64 = null;
        imagePreview.src = '';
        imageUpload.value = '';
        imagePreviewContainer.classList.add('hidden');
        
        addMessage("You", text, "user", sentImage);

        // Format message for API
        let messageContent;
        if (sentImage) {
            messageContent = [
                { type: "text", text: text || "Describe this image." },
                { type: "image_url", image_url: { url: sentImage } }
            ];
        } else {
            messageContent = text;
        }

        messages.push({ role: "user", content: messageContent });

        // Show typing indicator
        const typingId = addTypingIndicator();

        try {
            const response = await engine.chat.completions.create({
                messages: messages,
            });

            const reply = response.choices[0].message.content;
            
            removeElement(typingId);
            addMessage("AI", reply, "bot");
            messages.push({ role: "assistant", content: reply });

        } catch (error) {
            console.error("Chat error:", error);
            removeElement(typingId);
            addMessage("System", `Error generating response: ${error.message} (Did you send an image to a model that doesn't support vision?)`, "system");
        }
    }

    function addMessage(sender, text, type, imageSrc = null) {
        const msgDiv = document.createElement('div');
        msgDiv.className = `message ${type}`;

        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'avatar';
        avatarDiv.textContent = type === 'user' ? '👤' : (type === 'bot' ? '🤖' : '⚙️');

        const bubbleDiv = document.createElement('div');
        bubbleDiv.className = 'bubble';
        
        // Append image if present
        if (imageSrc) {
            const img = document.createElement('img');
            img.src = imageSrc;
            img.className = 'message-image';
            bubbleDiv.appendChild(img);
        }

        // Append text if present
        if (text) {
            const textSpan = document.createElement('span');
            textSpan.textContent = text;
            bubbleDiv.appendChild(textSpan);
        }

        msgDiv.appendChild(avatarDiv);
        msgDiv.appendChild(bubbleDiv);

        chatBox.appendChild(msgDiv);
        chatBox.scrollTop = chatBox.scrollHeight;
    }

    function addTypingIndicator() {
        const id = 'typing-' + Date.now();
        const msgDiv = document.createElement('div');
        msgDiv.className = `message bot`;
        msgDiv.id = id;

        const avatarDiv = document.createElement('div');
        avatarDiv.className = 'avatar';
        avatarDiv.textContent = '🤖';

        const bubbleDiv = document.createElement('div');
        bubbleDiv.className = 'bubble typing-indicator';
        
        for (let i = 0; i < 3; i++) {
            const dot = document.createElement('div');
            dot.className = 'dot';
            bubbleDiv.appendChild(dot);
        }

        msgDiv.appendChild(avatarDiv);
        msgDiv.appendChild(bubbleDiv);

        chatBox.appendChild(msgDiv);
        chatBox.scrollTop = chatBox.scrollHeight;
        
        return id;
    }

    function removeElement(id) {
        const el = document.getElementById(id);
        if (el) el.remove();
    }
});
