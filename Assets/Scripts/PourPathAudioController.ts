/**
 * PourPathAudioController
 *
 * Owns the three short feedback sounds used by the experience:
 *  - click: button / input confirmation
 *  - slow:  "slow down" cue
 *  - done:  completion chime
 *
 * Each sound lives on its own child SceneObject with a dedicated AudioComponent
 * set to LowLatency playback (input/cue SFX). No music, no looping.
 * Public API: playClick(), playSlow(), playDone(). All are safe to call before
 * onAwake has run (they simply do nothing).
 *
 * onAwake only creates objects/components owned by this component; it does not
 * touch any sibling script.
 */

const CLICK_TRACK = requireAsset("../GeneratedSFX/ButtonClick.wav") as AudioTrackAsset;
const SLOW_TRACK = requireAsset("../GeneratedSFX/SlowCue.wav") as AudioTrackAsset;
const DONE_TRACK = requireAsset("../GeneratedSFX/DoneChime.wav") as AudioTrackAsset;

@component
export class PourPathAudioController extends BaseScriptComponent {
  @input volume: number = 1.0;

  private clickAudio: AudioComponent | null = null;
  private slowAudio: AudioComponent | null = null;
  private doneAudio: AudioComponent | null = null;

  onAwake(): void {
    this.clickAudio = this.createAudio("ClickAudio", CLICK_TRACK);
    this.slowAudio = this.createAudio("SlowAudio", SLOW_TRACK);
    this.doneAudio = this.createAudio("DoneAudio", DONE_TRACK);
  }

  playClick(): void {
    this.playOn(this.clickAudio);
  }

  playSlow(): void {
    this.playOn(this.slowAudio);
  }

  playDone(): void {
    this.playOn(this.doneAudio);
  }

  private createAudio(name: string, track: AudioTrackAsset): AudioComponent | null {
    const obj = global.scene.createSceneObject(name);
    obj.setParent(this.getSceneObject());
    const audio = obj.createComponent("Component.AudioComponent") as AudioComponent;
    if (isNull(audio)) {
      print("PourPathAudioController: failed to create AudioComponent for " + name);
      return null;
    }
    audio.audioTrack = track;
    audio.playbackMode = Audio.PlaybackMode.LowLatency;
    audio.volume = this.volume;
    return audio;
  }

  private playOn(audio: AudioComponent | null): void {
    if (!audio || isNull(audio)) {
      return;
    }
    if (audio.isPlaying()) {
      audio.stop(true);
    }
    audio.play(1);
  }
}
