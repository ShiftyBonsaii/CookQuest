// The "tavern bell" timer sound from the shop.
import { createAudioPlayer, type AudioPlayer } from 'expo-audio';

let player: AudioPlayer | null = null;

export function playBell() {
  try {
    if (!player) player = createAudioPlayer(require('../../assets/sounds/bell.wav'));
    player.seekTo(0);
    player.play();
  } catch {
    // Sound is a nice extra; never break the timer over it.
  }
}
