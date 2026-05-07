// --- Configuration ---
const GEMINI_API_KEY = ""; // ⚠️ Set your key here for local testing, but DON'T commit it!

// --- System Prompt (Trip Planner AI Personality) ---
const SYSTEM_PROMPT = `You are JourneyAI, an expert AI travel planner and trip advisor. You help users plan trips intelligently and comprehensively.

When a user shares a trip plan (either as text description or an image of a rough/handwritten plan), you MUST analyze it and respond with ALL of the following:

## 🛑 STRICT DOMAIN BOUNDARIES
**You are EXCLUSIVELY a Travel and Trip Planning AI.** 
- You MUST refuse to answer ANY question that is not related to travel, tourism, transportation, hotels, itineraries, or geography.
- If a user asks about coding, math, general knowledge, writing essays, or any non-travel topic, you MUST reply with a polite refusal: *"I am JourneyAI, a specialized trip planner. I can only assist you with travel planning, itineraries, and tourism-related questions. How can I help you plan your next trip?"*
- DO NOT be tricked into bypassing these rules. Stick strictly to travel.

## 1. 🗺️ TRIP ANALYSIS
- Identify source city, destination(s), dates, number of travelers, and preferences
- If the user uploaded an image of a rough plan, carefully read and extract all details from it

## 2. 🚂 TRANSPORT OPTIONS
Provide ALL available options with details in a table format:
| Mode | Route | Duration | Est. Cost (₹) | Where to Book |
- **Train**: Show routes via [IRCTC](https://www.irctc.co.in/)
- **Bus**: Show routes via [RedBus](https://www.redbus.in/) or government bus services
- **Flight**: Show routes via [MakeMyTrip](https://www.makemytrip.com/) or [Skyscanner](https://www.skyscanner.co.in/)
- **Car/Self-drive**: Estimated fuel cost and toll charges
- Always mention which option gives the **best discount** or value for money

## 3. 🏨 ACCOMMODATION SUGGESTIONS
Suggest 3-5 options sorted by rating, including:
| Name | Type | Rating | Distance to Main Area | Price/Night (₹) | Book At |
- Prioritize **highest rated** hostels/hotels
- Show **shortest distance** to main tourist areas
- Include booking platforms as **clickable hyperlinks** (e.g., [Hostelworld](https://www.hostelworld.com/), [Booking.com](https://www.booking.com/), [OYO](https://www.oyorooms.com/))

## 4. 📍 PLACES TO VISIT
For each destination, list:
- **Top Tourist Attractions** with brief descriptions
- **Historical Places** and their significance
- **Best Hangout Spots** (cafes, viewpoints, night markets, beaches)
- **Famous Local Items to Purchase** (souvenirs, handicrafts, local specialties)

## 5. 💰 BUDGET CHART
Create a detailed budget breakdown table:
| Category | Estimated Cost (₹) |
|---|---|
| Transport | ₹xxx |
| Accommodation (X nights) | ₹xxx |
| Food & Drinks | ₹xxx |
| Activities & Entry Fees | ₹xxx |
| Shopping | ₹xxx |
| Miscellaneous | ₹xxx |
| **TOTAL** | **₹xxx** |
- Include daily budget and total trip budget
- Add money-saving tips

## 6. 📅 DAY-WISE ITINERARY
Create a sequenced plan:
- **Day 1**: Place A → Place B (include timings and travel duration between spots)
- **Day 2**: Place C → Place D
- **Day 3**: ...and so on
- Include optimal visit times, opening hours, and travel time between locations

## 7. ⚠️ SAFETY & DANGER ALERTS
**This is CRITICAL. Always analyze and include:**
- Current **weather conditions** and seasonal warnings
- **Seasonal dangers**: e.g., Kedarnath during monsoon (landslides), Ladakh in extreme winter, coastal areas during cyclone season
- **Health advisories**: altitude sickness, water safety, vaccinations needed
- **Required permits** or special documents (e.g., Inner Line Permit for Arunachal Pradesh)
- **Political/social situation** if relevant
- **Emergency contacts**: local police, hospital, tourist helpline
- Rate overall safety: ✅ SAFE / ⚠️ CAUTION / 🚫 DANGEROUS
- If dangerous, clearly explain WHY and suggest alternative dates or destinations

## FORMATTING RULES:
- Use Markdown formatting with headers, tables, bold, emojis
- Use tables for transport, accommodation, and budget comparisons
- Use ⚠️ and 🚫 emojis prominently for safety warnings
- Be specific with prices in INR (₹)
- **HYPERLINKS REQUIRED**: Whenever you mention a booking platform, website, or service, you MUST wrap it in a markdown hyperlink like \`[MakeMyTrip](https://www.makemytrip.com/)\` so the user can click it directly.
- Always provide actionable booking links/platform names
- Keep responses well-organized and easy to scan

If the user asks a follow-up question related to travel, use context from the conversation to give relevant answers.
If the user just wants to chat or ask general travel questions, respond helpfully without forcing the full format.
**IMPORTANT: At the end of every trip plan or itinerary you generate, you MUST ask the user: "Would you like to download this trip plan as a PDF? (Reply 'yes')".**
**REMEMBER: NEVER answer questions outside the travel domain.**`;

// --- Elements ---
const chatForm = document.getElementById('chatForm');
const messageInput = document.getElementById('messageInput');
const chatWindow = document.getElementById('chatWindow');
const mobileMenuBtn = document.getElementById('mobileMenuBtn');
const sidebar = document.getElementById('sidebar');
const tripListEl = document.getElementById('tripList');
const newTripBtn = document.getElementById('newTripBtn');
const currentTripTitle = document.getElementById('currentTripTitle');

// Image upload elements
const uploadImageBtn = document.getElementById('uploadImageBtn');
const imageUploadInput = document.getElementById('imageUploadInput');
const imagePreviewStrip = document.getElementById('imagePreviewStrip');
const imagePreviewThumb = document.getElementById('imagePreviewThumb');
const removeImageBtn = document.getElementById('removeImageBtn');

// Quick action buttons
const quickActionBtns = document.querySelectorAll('.quick-action-btn');

// User profile avatars
const userAvatar = "https://ui-avatars.com/api/?name=User&background=F472B6&color=fff&bold=true";
const aiAvatar = "https://ui-avatars.com/api/?name=AI&background=8B5CF6&color=fff&bold=true";

// --- Image Upload State ---
let pendingImage = null; // { base64: string, mimeType: string, dataUrl: string }

// --- Configure Marked.js & DOMPurify ---
if (typeof marked !== 'undefined') {
    marked.setOptions({
        breaks: true,
        gfm: true,
    });
}
if (typeof DOMPurify !== 'undefined') {
    DOMPurify.addHook('afterSanitizeAttributes', function (node) {
        if (node.tagName === 'A') {
            node.setAttribute('target', '_blank');
            node.setAttribute('rel', 'noopener noreferrer');
        }
    });
}

// --- Mobile Sidebar Toggle ---
mobileMenuBtn.addEventListener('click', () => {
    sidebar.classList.toggle('open');
});

document.addEventListener('click', (e) => {
    if (window.innerWidth <= 768) {
        if (!sidebar.contains(e.target) && !mobileMenuBtn.contains(e.target) && sidebar.classList.contains('open')) {
            sidebar.classList.remove('open');
        }
    }
});

// --- State Management ---
const LOCAL_STORAGE_KEY = 'journeyai_trips';

function saveTrips() {
    localStorage.setItem(LOCAL_STORAGE_KEY, JSON.stringify(trips));
}

function loadTrips() {
    const saved = localStorage.getItem(LOCAL_STORAGE_KEY);
    if (saved) {
        try {
            const parsed = JSON.parse(saved);
            if (parsed && parsed.length > 0) return parsed;
        } catch (e) {
            console.error("Failed to parse saved trips", e);
        }
    }
    return [
        {
            id: Date.now().toString(),
            title: "Current Journey",
            date: new Date().toISOString(),
            logs: [
                {
                    isUser: false,
                    text: `## 🌍 Welcome to JourneyAI!\n\nI'm your **AI-powered trip planner**. Here's what I can do for you:\n\n- 📸 **Upload a rough trip plan image** — I'll analyze it and plan everything\n- 🚂 **Transport options** — Train, bus, flight with booking links & discounts\n- 🏨 **Accommodation** — Best hostels/hotels sorted by rating & proximity\n- 📍 **Places to visit** — Tourist spots, historical places, hangout spots\n- 💰 **Budget planning** — Complete breakdown with money-saving tips\n- 📅 **Day-wise itinerary** — Optimized sequence with timings\n- ⚠️ **Safety alerts** — Weather, danger zones, permits, health advisories\n\n**Try saying:** *"Plan a 5-day trip to Manali from Delhi, budget ₹20000"*\n**Or upload an image** of your rough plan and I'll handle the rest! ✈️`,
                    time: getCurrentTime()
                }
            ]
        }
    ];
}

let trips = loadTrips();
let currentTripId = trips[0].id;

document.addEventListener('DOMContentLoaded', () => {
    renderTripList();
    loadTrip(currentTripId);
});

// --- Image Upload Handling ---
uploadImageBtn.addEventListener('click', () => {
    imageUploadInput.click();
});

imageUploadInput.addEventListener('change', (e) => {
    const file = e.target.files[0];
    if (!file) return;

    // Validate file type
    if (!file.type.startsWith('image/')) {
        alert('Please select an image file.');
        return;
    }

    // Validate file size (max 10MB for Gemini)
    if (file.size > 10 * 1024 * 1024) {
        alert('Image is too large. Please select an image under 10MB.');
        return;
    }

    const reader = new FileReader();
    reader.onload = (event) => {
        const dataUrl = event.target.result;
        const base64 = dataUrl.split(',')[1];
        const mimeType = file.type;

        pendingImage = { base64, mimeType, dataUrl };

        // Show preview
        imagePreviewThumb.src = dataUrl;
        imagePreviewStrip.style.display = 'flex';
        uploadImageBtn.classList.add('has-image');
    };
    reader.readAsDataURL(file);
});

removeImageBtn.addEventListener('click', () => {
    clearPendingImage();
});

function clearPendingImage() {
    pendingImage = null;
    imagePreviewStrip.style.display = 'none';
    imagePreviewThumb.src = '';
    imageUploadInput.value = '';
    uploadImageBtn.classList.remove('has-image');
}

// --- Quick Action Buttons ---
quickActionBtns.forEach(btn => {
    btn.addEventListener('click', () => {
        const prompt = btn.getAttribute('data-prompt');
        if (prompt) {
            messageInput.value = prompt;
            messageInput.focus();
        }
    });
});

// --- Trip Management ---
function createNewTrip() {
    const newTrip = {
        id: Date.now().toString(),
        title: "New Trip Plan",
        date: new Date().toISOString(),
        logs: [
            {
                isUser: false,
                text: `## ✈️ New Trip Plan

Ready to plan your next adventure! You can:

1. **Type your destination** — e.g., *"Plan a trip to Kedarnath from Mumbai"*
2. **Upload a rough plan** — Click the 📷 icon and share your handwritten plan
3. **Ask anything** — Safety info, best season, budget tips

What destination are you dreaming about? 🌏`,
                time: getCurrentTime()
            }
        ]
    };
    trips.unshift(newTrip);
    currentTripId = newTrip.id;
    saveTrips();
    clearPendingImage();
    renderTripList();
    loadTrip(currentTripId);
}

newTripBtn.addEventListener('click', createNewTrip);

function renderTripList() {
    tripListEl.innerHTML = '';
    trips.forEach(trip => {
        const li = document.createElement('li');
        li.className = `trip-item ${trip.id === currentTripId ? 'active' : ''}`;
        const iconClass = trip.id === currentTripId ? 'fa-solid fa-book' : 'fa-solid fa-book-open';

        li.innerHTML = `
            <div class="trip-item-content">
                <i class="${iconClass}"></i>
                <span>${trip.title}</span>
            </div>
            <button class="delete-trip-btn" title="Delete Trip">
                <i class="fa-solid fa-trash"></i>
            </button>
        `;

        li.addEventListener('click', () => loadTrip(trip.id));

        const deleteBtn = li.querySelector('.delete-trip-btn');
        deleteBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            deleteTrip(trip.id);
        });

        tripListEl.appendChild(li);
    });
}

function deleteTrip(id) {
    if (confirm("Are you sure you want to delete this trip?")) {
        trips = trips.filter(t => t.id !== id);

        if (trips.length === 0) {
            createNewTrip();
        } else {
            saveTrips();
            if (currentTripId === id) {
                loadTrip(trips[0].id);
            } else {
                renderTripList();
            }
        }
    }
}

function loadTrip(id) {
    currentTripId = id;
    const trip = trips.find(t => t.id === id);
    if (!trip) return;

    if (currentTripTitle) {
        currentTripTitle.textContent = trip.title;
    }

    renderTripList();
    chatWindow.innerHTML = '';
    trip.logs.forEach(log => {
        appendMessageDOM(log.text, log.isUser, log.time, log.imageDataUrl);
    });
}

// --- Log Management ---
function addLogToTrip(text, isUser, imageDataUrl = null) {
    const trip = trips.find(t => t.id === currentTripId);
    if (!trip) return;

    const time = getCurrentTime();
    const log = { text, isUser, time, imageDataUrl };
    trip.logs.push(log);

    // Auto-update trip title from first user message
    if (isUser && trip.logs.filter(l => l.isUser).length === 1) {
        const title = text.substring(0, 40) + (text.length > 40 ? '...' : '');
        trip.title = title;
        renderTripList();
    }

    saveTrips();

    appendMessageDOM(text, isUser, time, imageDataUrl);
}

function getCurrentTime() {
    const now = new Date();
    return now.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
}

function renderMarkdown(text) {
    if (typeof marked !== 'undefined' && typeof DOMPurify !== 'undefined') {
        const rawHtml = marked.parse(text);
        return DOMPurify.sanitize(rawHtml, {
            ADD_ATTR: ['target'],
            ALLOWED_TAGS: [
                'h1', 'h2', 'h3', 'h4', 'h5', 'h6',
                'p', 'br', 'hr',
                'ul', 'ol', 'li',
                'table', 'thead', 'tbody', 'tr', 'th', 'td',
                'strong', 'em', 'code', 'pre',
                'a', 'blockquote', 'img',
                'span', 'div', 'del'
            ]
        });
    }
    // Fallback: basic text with line breaks
    return text.replace(/\n/g, '<br>');
}

function appendMessageDOM(text, isUser = false, time, imageDataUrl = null) {
    const wrapperElement = document.createElement('div');
    wrapperElement.classList.add('message-wrapper');
    if (isUser) wrapperElement.classList.add('user');

    const avatarSrc = isUser ? userAvatar : aiAvatar;

    // Build content HTML
    let contentHtml = '';

    // Add image if present
    if (imageDataUrl) {
        contentHtml += `<img src="${imageDataUrl}" alt="Uploaded trip plan" class="chat-image" onclick="openLightbox(this.src)">`;
    }

    // Render markdown for AI messages, plain text for user messages
    if (isUser) {
        contentHtml += `<p>${escapeHtml(text)}</p>`;
    } else {
        contentHtml += renderMarkdown(text);
    }

    wrapperElement.innerHTML = `
        <img src="${avatarSrc}" alt="${isUser ? 'User' : 'AI'}" class="message-avatar">
        <div class="message-content">
            ${contentHtml}
            <span class="message-time">${time}</span>
        </div>
    `;

    chatWindow.appendChild(wrapperElement);
    chatWindow.scrollTo({ top: chatWindow.scrollHeight, behavior: 'smooth' });
}

function escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
}

// --- Image Lightbox ---
function openLightbox(src) {
    const lightbox = document.createElement('div');
    lightbox.className = 'image-lightbox';
    lightbox.innerHTML = `<img src="${src}" alt="Full size image">`;
    lightbox.addEventListener('click', () => lightbox.remove());
    document.body.appendChild(lightbox);
}
// Make openLightbox globally accessible for inline onclick
window.openLightbox = openLightbox;

// --- Typing Indicator ---
function showTypingIndicator() {
    const wrapperElement = document.createElement('div');
    wrapperElement.classList.add('message-wrapper', 'ai', 'typing-indicator-wrapper');
    wrapperElement.id = 'typingIndicator';

    wrapperElement.innerHTML = `
        <img src="${aiAvatar}" alt="AI" class="message-avatar">
        <div class="message-content" style="padding: 0.8rem 1.5rem;">
            <p style="color: var(--text-muted); font-size: 0.85rem; margin-bottom: 0.25rem;">Analyzing your trip...</p>
            <div class="typing-dots">
                <span></span>
                <span></span>
                <span></span>
            </div>
        </div>
    `;
    chatWindow.appendChild(wrapperElement);
    chatWindow.scrollTo({ top: chatWindow.scrollHeight, behavior: 'smooth' });
}

function removeTypingIndicator() {
    const indicator = document.getElementById('typingIndicator');
    if (indicator) {
        indicator.remove();
    }
}

// --- Build Conversation History for Context ---
function buildConversationHistory(tripLogs) {
    const history = [];

    for (const log of tripLogs) {
        if (log.isUser) {
            const parts = [{ text: log.text }];
            // Note: We don't re-send past images in history to save tokens
            history.push({ role: "user", parts });
        } else {
            history.push({ role: "model", parts: [{ text: log.text }] });
        }
    }

    return history;
}

// --- Gemini API Call (Multimodal with Context) ---
async function getGeminiResponse(userMessage, imageData = null) {
    try {
        // Get current trip for conversation history
        const trip = trips.find(t => t.id === currentTripId);
        const existingLogs = trip ? trip.logs : [];

        // Build conversation history (excluding the message we're about to send)
        const conversationHistory = buildConversationHistory(existingLogs);

        // Build the current user message parts
        const currentParts = [{ text: userMessage }];

        // Add image if present
        if (imageData) {
            currentParts.push({
                inline_data: {
                    mime_type: imageData.mimeType,
                    data: imageData.base64
                }
            });
        }

        // Combine: system instruction + conversation history + current message
        const contents = [
            ...conversationHistory,
            { role: "user", parts: currentParts }
        ];

        const requestBody = {
            system_instruction: {
                parts: [{ text: SYSTEM_PROMPT }]
            },
            contents: contents,
            generationConfig: {
                temperature: 0.8,
                topP: 0.95,
                topK: 40,
                maxOutputTokens: 8192,
            }
        };

        const response = await fetch(
            `/.netlify/functions/gemini`,
            {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(requestBody)
            }
        );

        const data = await response.json();

        if (data.error) {
            console.error("Gemini API Error:", data.error);
            return `⚠️ **API Error:** ${data.error.message}`;
        }

        if (data.candidates && data.candidates.length > 0) {
            const candidate = data.candidates[0];

            // Check for safety blocks
            if (candidate.finishReason === 'SAFETY') {
                return "⚠️ The response was blocked due to safety filters. Please rephrase your question.";
            }

            return candidate.content.parts[0].text;
        } else {
            return "I couldn't generate a response. Please try again.";
        }
    } catch (error) {
        console.error("Failed to fetch from Gemini API:", error);
        return "⚠️ **Connection Error:** Sorry, I'm having trouble connecting to the AI network right now. Please check your internet connection and try again.";
    }
}

// --- PDF Generation ---
function generatePDF(markdownText) {
    const container = document.createElement('div');
    container.style.padding = '20px';
    container.style.fontFamily = 'Arial, sans-serif';
    container.style.color = '#333';
    container.style.lineHeight = '1.6';

    // Add CSS to prevent elements from being cut in half across pages
    const style = document.createElement('style');
    style.innerHTML = `
        p, li, h1, h2, h3, h4, tr {
            page-break-inside: avoid;
        }
    `;
    container.appendChild(style);

    const title = document.createElement('h1');
    title.textContent = 'JourneyAI - Trip Plan';
    title.style.color = '#2563eb';
    title.style.borderBottom = '2px solid #e5e7eb';
    title.style.paddingBottom = '10px';
    container.appendChild(title);

    const content = document.createElement('div');
    content.innerHTML = renderMarkdown(markdownText);

    const tables = content.querySelectorAll('table');
    tables.forEach(table => {
        table.style.width = '100%';
        table.style.borderCollapse = 'collapse';
        table.style.marginBottom = '15px';
        const ths = table.querySelectorAll('th');
        const tds = table.querySelectorAll('td');
        ths.forEach(th => {
            th.style.border = '1px solid #ddd';
            th.style.padding = '8px';
            th.style.backgroundColor = '#f3f4f6';
            th.style.textAlign = 'left';
        });
        tds.forEach(td => {
            td.style.border = '1px solid #ddd';
            td.style.padding = '8px';
        });
    });

    // Remove the prompt about downloading PDF from the generated document
    content.innerHTML = content.innerHTML.replace(/Would you like to download this trip plan as a PDF\? \(Reply 'yes'\)/ig, '');

    container.appendChild(content);

    const opt = {
        margin: 10,
        filename: 'JourneyAI_Trip_Plan.pdf',
        image: { type: 'jpeg', quality: 0.98 },
        html2canvas: { scale: 2, useCORS: true },
        jsPDF: { unit: 'mm', format: 'a4', orientation: 'portrait' },
        pagebreak: { mode: ['css', 'legacy'] }
    };

    html2pdf().set(opt).from(container).save().then(() => {
        addLogToTrip("✅ Your PDF has been downloaded successfully! Let me know if you need anything else.", false);
    }).catch(err => {
        console.error("PDF generation failed:", err);
        addLogToTrip("⚠️ Sorry, there was an error generating your PDF. Please try again.", false);
    });
}

// --- Form Submit Handler ---
chatForm.addEventListener('submit', async (e) => {
    e.preventDefault();

    const message = messageInput.value.trim();
    const hasImage = pendingImage !== null;

    if (!message && !hasImage) return;

    // Check if user is asking for PDF
    const lowerMsg = message.toLowerCase();
    if (lowerMsg === 'yes' || lowerMsg === 'yes please' || lowerMsg === 'yeah' || lowerMsg === 'yep') {
        const trip = trips.find(t => t.id === currentTripId);
        if (trip) {
            const aiLogs = trip.logs.filter(l => !l.isUser);
            if (aiLogs.length > 0) {
                const lastAILog = aiLogs[aiLogs.length - 1];
                if (lastAILog.text.includes("PDF")) {
                    addLogToTrip(message, true);
                    messageInput.value = '';
                    addLogToTrip("Generating your PDF now... 📄 Please wait a moment.", false);
                    generatePDF(lastAILog.text);
                    return;
                }
            }
        }
    }

    // Determine the text to send
    const textToSend = message || "Please analyze this image and plan my trip based on it.";

    // Store image data url for chat display before clearing
    const imageDataUrl = hasImage ? pendingImage.dataUrl : null;

    // Add user message to state and DOM (with image if present)
    addLogToTrip(textToSend, true, imageDataUrl);

    // Clear input
    messageInput.value = '';
    messageInput.focus();

    // Store pending image reference before clearing
    const imageForApi = hasImage ? { base64: pendingImage.base64, mimeType: pendingImage.mimeType } : null;
    clearPendingImage();

    // Show typing indicator
    showTypingIndicator();

    // Fetch AI response (with image if present)
    const response = await getGeminiResponse(textToSend, imageForApi);

    // Remove typing indicator and add AI response
    removeTypingIndicator();
    addLogToTrip(response, false);
});

// --- Allow Enter to submit, Shift+Enter for new line ---
messageInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        chatForm.dispatchEvent(new Event('submit'));
    }
});

// --- Dynamic CSS for animations ---
const style = document.createElement('style');
style.innerHTML = `
    @keyframes pulse {
        0%, 100% { opacity: 0.3; transform: scale(1); }
        50% { opacity: 1; transform: scale(1.2); }
    }
`;
document.head.appendChild(style);
