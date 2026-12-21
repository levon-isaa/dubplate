import AVFAudio
import ExpoModulesCore
import ShazamKit

// Matches a scan's audio against Shazam's catalog (released music), for scans Dubplate's own engine could not
// place. Only a signature made on the phone goes to Apple, never the audio.
// Shazam's catalog needs the ShazamKit App Service on the app's identifier (a paid Apple Developer account).
// Without it the answer is an error, and the app carries on as if Shazam had found nothing.
public class DubplateShazamModule: Module {
  private var testPlayer: AVAudioPlayer?

  public func definition() -> ModuleDefinition {
    Name("DubplateShazam")

    // Test hook (README, "Test a scan from the Mac"): plays a file through the scan's own sound session without
    // changing it, like music from another app on the same iPhone. Only test scans launched from the Mac use it.
    Function("testPlay") { (path: String) -> Bool in
      guard let p = try? AVAudioPlayer(contentsOf: URL(fileURLWithPath: path)) else { return false }
      p.volume = 1
      p.prepareToPlay()
      self.testPlayer = p
      return p.play()
    }
    Function("testStop") {
      self.testPlayer?.stop()
      self.testPlayer = nil
    }

    // What iOS says about sound right now, saved with each scan to see why one heard the music faintly: the
    // session's category and mode, the microphone and speaker in use, whether another app is playing, the volume.
    Function("audioRoute") { () -> [String: Any] in
      let s = AVAudioSession.sharedInstance()
      return [
        "category": s.category.rawValue.replacingOccurrences(of: "AVAudioSessionCategory", with: ""),
        "mode": s.mode.rawValue.replacingOccurrences(of: "AVAudioSessionMode", with: ""),
        "inputs": s.currentRoute.inputs.map { "\($0.portType.rawValue) \($0.selectedDataSource?.dataSourceName ?? "")" },
        "outputs": s.currentRoute.outputs.map { $0.portType.rawValue },
        "otherAudio": s.isOtherAudioPlaying,
        "volume": Double(s.outputVolume),
        "gain": Double(s.inputGain),
      ]
    }

    // pcm: 16-bit mono little-endian samples as base64, at sampleRate. Resolves with the match, with
    // { none: true }, or with { error, code }.
    AsyncFunction("match") { (pcm: String, sampleRate: Double, promise: Promise) in
      guard let data = Data(base64Encoded: pcm), data.count >= 2, sampleRate > 0 else {
        promise.resolve(["error": "No audio", "code": -1])
        return
      }
      do {
        MatchJob.start(try signature(data, sampleRate), promise)
      } catch {
        promise.resolve(["error": error.localizedDescription, "code": (error as NSError).code])
      }
    }
  }
}

private func buffer(_ data: Data, _ rate: Double) -> AVAudioPCMBuffer? {
  let n = data.count / 2
  guard let format = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: rate, channels: 1, interleaved: false),
        let buf = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: AVAudioFrameCount(n)),
        let out = buf.floatChannelData?[0] else { return nil }
  buf.frameLength = AVAudioFrameCount(n)
  data.withUnsafeBytes { raw in
    let s = raw.bindMemory(to: Int16.self)
    for i in 0..<n { out[i] = Float(Int16(littleEndian: s[i])) / 32768 }
  }
  return buf
}

// To 44.1 kHz, for a sample rate the signature generator does not take.
private func resample(_ input: AVAudioPCMBuffer, to rate: Double) -> AVAudioPCMBuffer? {
  guard let format = AVAudioFormat(commonFormat: .pcmFormatFloat32, sampleRate: rate, channels: 1, interleaved: false),
        let converter = AVAudioConverter(from: input.format, to: format) else { return nil }
  let cap = AVAudioFrameCount(Double(input.frameLength) * rate / input.format.sampleRate) + 1024
  guard let out = AVAudioPCMBuffer(pcmFormat: format, frameCapacity: cap) else { return nil }
  var given = false
  var err: NSError?
  converter.convert(to: out, error: &err) { _, status in
    if given { status.pointee = .endOfStream; return nil }
    given = true
    status.pointee = .haveData
    return input
  }
  return err == nil ? out : nil
}

private func signature(_ data: Data, _ rate: Double) throws -> SHSignature {
  guard let buf = buffer(data, rate) else { throw NSError(domain: "DubplateShazam", code: -2, userInfo: [NSLocalizedDescriptionKey: "Bad audio"]) }
  let gen = SHSignatureGenerator()
  do {
    try gen.append(buf, at: nil)
  } catch {
    guard let b44 = resample(buf, to: 44100) else { throw error }
    let g2 = SHSignatureGenerator()
    try g2.append(b44, at: nil)
    return g2.signature()
  }
  return gen.signature()
}

// One match request. SHSession holds its delegate weakly, so each job keeps itself alive until it answers.
private final class MatchJob: NSObject, SHSessionDelegate {
  private static let lock = NSLock()
  private static var running: [ObjectIdentifier: MatchJob] = [:]

  private let session = SHSession()
  private let promise: Promise

  private init(_ promise: Promise) {
    self.promise = promise
    super.init()
    session.delegate = self
  }

  static func start(_ sig: SHSignature, _ promise: Promise) {
    let job = MatchJob(promise)
    lock.lock(); running[ObjectIdentifier(job)] = job; lock.unlock()
    job.session.match(sig)
  }

  private func done(_ value: [String: Any]) {
    MatchJob.lock.lock()
    let mine = MatchJob.running.removeValue(forKey: ObjectIdentifier(self)) != nil
    MatchJob.lock.unlock()
    if mine { promise.resolve(value) }
  }

  func session(_ session: SHSession, didFind match: SHMatch) {
    guard let m = match.mediaItems.first else { done(["none": true]); return }
    done([
      "title": m.title ?? "",
      "artist": m.artist ?? "",
      "isrc": m.isrc ?? "",
      "shazamId": m.shazamID ?? "",
      "art": m.artworkURL?.absoluteString ?? "",
      "apple": m.appleMusicURL?.absoluteString ?? "",
      "web": m.webURL?.absoluteString ?? "",
      "genres": m.genres,
      "offset": m.matchOffset,
      "skew": Double(m.frequencySkew),
    ])
  }

  func session(_ session: SHSession, didNotFindMatchFor signature: SHSignature, error: Error?) {
    if let error {
      done(["error": error.localizedDescription, "code": (error as NSError).code, "domain": (error as NSError).domain])
    } else {
      done(["none": true])
    }
  }
}
