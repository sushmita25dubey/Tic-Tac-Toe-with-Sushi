/* ==========================================================================
   SUSHI COMPANION CONTROLLER - SPEECH ONLY (STATIC Mascot)
   ========================================================================== */

const Sushi = (function() {
    // DOM Elements
    let charWrapper;
    let speechBubble;
    let speechText;

    // State Variables
    let speechTimeout = null;
    let typingInterval = null;

    /* --- Speech & Typing System --- */
    function speakTextTypewriter(text, callback) {
        if (typingInterval) clearInterval(typingInterval);
        
        speechBubble.classList.remove('active');
        void speechBubble.offsetWidth; // Force reflow
        speechBubble.classList.add('active');
        
        speechText.innerHTML = '';
        let index = 0;
        
        typingInterval = setInterval(() => {
            if (index < text.length) {
                speechText.innerHTML += text.charAt(index);
                index++;
            } else {
                clearInterval(typingInterval);
                typingInterval = null;
                if (callback) callback();
            }
        }, 30); // 30ms typing speed
    }

    /* --- Public API (Backwards-Compatible No-Ops) --- */

    function init() {
        charWrapper = document.getElementById('sushi-character');
        speechBubble = document.getElementById('sushi-speech-bubble');
        speechText = document.getElementById('sushi-speech-text');

        // Set initial idle speech bubble state
        react(null, "Let's play Tic-Tac-Toe! 🎮");
    }

    function setExpression(expr) {
        // No-op: Sushi remains a completely static PNG mascot
    }

    function react(expr, speechStr, customDuration = 4000) {
        if (speechTimeout) clearTimeout(speechTimeout);
        
        if (speechStr) {
            speakTextTypewriter(speechStr, () => {
                // If it is a temporary game reaction (e.g. Win, Lose, Draw), revert to waiting text after delay
                if (expr !== 'waiting' && expr !== 'thinking' && speechStr !== "Your turn!" && speechStr !== "Hmm... let me think 🤔") {
                    speechTimeout = setTimeout(() => {
                        react('waiting', "Your turn!");
                    }, customDuration);
                }
            });
        }
    }

    function trackCursor(x, y) {
        // No-op: Gaze tracking is disabled to keep character static
    }

    function lookAtCell(cellIndex) {
        // No-op: Gaze tracking is disabled to keep character static
    }

    return {
        init: init,
        react: react,
        setExpression: setExpression,
        trackCursor: trackCursor,
        lookAtCell: lookAtCell
    };
})();
