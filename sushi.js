
const Sushi = (function() {
    // DOM Elements
    let charWrapper;
    let speechBubble;
    let speechText;

    let speechTimeout = null;
    let typingInterval = null;

    function speakTextTypewriter(text, callback) {
        if (typingInterval) clearInterval(typingInterval);
        
        speechBubble.classList.remove('active');
        void speechBubble.offsetWidth; 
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
        }, 30); 
    }



    function init() {
        charWrapper = document.getElementById('sushi-character');
        speechBubble = document.getElementById('sushi-speech-bubble');
        speechText = document.getElementById('sushi-speech-text');

        react(null, "Let's play Tic-Tac-Toe! 🎮");
    }

    function setExpression(expr) {
    
    }

    function react(expr, speechStr, customDuration = 4000) {
        if (speechTimeout) clearTimeout(speechTimeout);
        
        if (speechStr) {
            speakTextTypewriter(speechStr, () => {
               
                if (expr !== 'waiting' && expr !== 'thinking' && speechStr !== "Your turn!" && speechStr !== "Hmm... let me think 🤔") {
                    speechTimeout = setTimeout(() => {
                        react('waiting', "Your turn!");
                    }, customDuration);
                }
            });
        }
    }

    function trackCursor(x, y) {
        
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
