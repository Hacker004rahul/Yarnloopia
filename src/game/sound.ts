import { playAudio, type AudioKey } from './audio'

type YarnSound = 'select' | 'pull' | 'collect' | 'error'

const soundKeys: Record<YarnSound, AudioKey> = {
  select: 'yarn-select',
  pull: 'yarn-pull',
  collect: 'yarn-collect',
  error: 'blocked-strand',
}

export function playYarnSound(sound: YarnSound) {
  playAudio(soundKeys[sound])
}
