// Hands the microphone's samples to the page. Runs on the audio thread, so it
// does nothing else.
registerProcessor('pcm', class extends AudioWorkletProcessor {
  process(inputs) {
    const ch = inputs[0]?.[0];
    if (ch) this.port.postMessage(ch.slice(0));
    return true;
  }
});
