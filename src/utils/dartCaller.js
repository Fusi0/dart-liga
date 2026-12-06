let requiredTimer;
let activeUtterance;
let requiredGeneration = 0;

function scheduleRequired(remainingScore, generation) {
  try {
    requiredTimer = window.setTimeout(() => {
      requiredTimer = undefined;
      if (generation === requiredGeneration) {
        speak(`You require ${remainingScore}`);
      }
    }, 900);
  } catch {
    requiredTimer = undefined;
  }
}

function getSpeechSynthesis() {
  try {
    if (typeof window === 'undefined' || !('speechSynthesis' in window)) {
      return null;
    }
    return window.speechSynthesis;
  } catch {
    return null;
  }
}

function speak(text) {
  try {
    const synthesis = getSpeechSynthesis();
    if (!synthesis || typeof SpeechSynthesisUtterance === 'undefined') return;

    requiredGeneration += 1;
    if (requiredTimer) {
      window.clearTimeout(requiredTimer);
      requiredTimer = undefined;
    }
    activeUtterance = undefined;
    synthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 0.95;

    const voices = synthesis.getVoices();
    utterance.voice =
      voices.find(
        (voice) =>
          voice.lang?.toLowerCase().startsWith('en-gb') ||
          /daniel|google uk english male/i.test(voice.name),
      ) ||
      voices.find((voice) => voice.lang?.toLowerCase().startsWith('en')) ||
      null;
    utterance.lang = utterance.voice?.lang || 'en-GB';
    activeUtterance = utterance;
    utterance.onend = () => {
      if (activeUtterance === utterance) activeUtterance = undefined;
    };
    synthesis.speak(utterance);
  } catch {
    activeUtterance = undefined;
    // Speech synthesis is optional and can fail in browser/device-specific ways.
  }
}

export function stopDartCaller() {
  try {
    requiredGeneration += 1;
    if (requiredTimer) {
      window.clearTimeout(requiredTimer);
      requiredTimer = undefined;
    }
    activeUtterance = undefined;
    getSpeechSynthesis()?.cancel();
  } catch {
    // Audio cancellation is best-effort on unsupported devices.
  }
}

export function speakTurnScore(points) {
  try {
    if (!Number.isFinite(points)) return;
    if (points === 180) {
      speak('One hundred and eighty!');
    } else if (points === 0) {
      speak('No score');
    } else {
      speak(String(points));
    }
  } catch {
    // Keep optional audio failures from affecting scoring.
  }
}

export function speakBust() {
  try {
    speak('No score! Bust!');
  } catch {
    // Keep optional audio failures from affecting scoring.
  }
}

export function speakCheckout({ isMatchWin }) {
  try {
    speak(
      isMatchWin
        ? 'Game shot, and the match!'
        : 'Game shot, and the leg!',
    );
  } catch {
    // Keep optional audio failures from affecting scoring.
  }
}

export function speakRequired(remainingScore) {
  try {
    if (
      !Number.isInteger(remainingScore) ||
      remainingScore < 2 ||
      remainingScore > 170
    ) {
      return;
    }
    const generation = ++requiredGeneration;
    if (requiredTimer) window.clearTimeout(requiredTimer);
    requiredTimer = undefined;
    const previousUtterance = activeUtterance;
    if (previousUtterance) {
      const scheduleAfterUtterance = () => {
        if (generation !== requiredGeneration) return;
        if (activeUtterance === previousUtterance) {
          activeUtterance = undefined;
        }
        scheduleRequired(remainingScore, generation);
      };
      previousUtterance.onend = scheduleAfterUtterance;
      previousUtterance.onerror = scheduleAfterUtterance;
    } else {
      scheduleRequired(remainingScore, generation);
    }
  } catch {
    // Keep optional audio failures from affecting scoring.
  }
}
