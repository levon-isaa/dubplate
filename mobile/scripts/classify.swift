// Runs Apple's built-in sound classifier (the one the app uses, src/audio/techno.ts) on audio files and prints, per file,
// the mean confidence of each class over its windows, as one JSON line. Used by scripts/techno-test.ts.
import Foundation
import SoundAnalysis

final class Obs: NSObject, SNResultsObserving {
  var sum: [String: Double] = [:]
  var n = 0
  func request(_ request: SNRequest, didProduce result: SNResult) {
    guard let r = result as? SNClassificationResult else { return }
    n += 1
    for c in r.classifications { sum[c.identifier, default: 0] += c.confidence }
  }
}
let keys = ["music", "singing", "rapping", "speech", "choir_singing", "guitar", "electric_guitar", "acoustic_guitar", "bass_guitar", "piano", "keyboard_musical", "violin_fiddle", "orchestra", "saxophone", "trumpet", "synthesizer", "drum_kit", "drum", "bass_drum", "snare_drum", "hi_hat", "crowd", "cheering", "applause", "laughter", "whistling", "humming"]
for path in CommandLine.arguments.dropFirst() {
  do {
    let a = try SNAudioFileAnalyzer(url: URL(fileURLWithPath: path))
    let req = try SNClassifySoundRequest(classifierIdentifier: .version1)
    let o = Obs()
    try a.add(req, withObserver: o)
    a.analyze()
    let mean = o.sum.mapValues { $0 / Double(max(o.n, 1)) }
    let top = mean.sorted { $0.value > $1.value }.prefix(12).map { [$0.key, String(format: "%.2f", $0.value)] }
    var k: [String: String] = [:]
    for key in keys { if let v = mean[key] { k[key] = String(format: "%.3f", v) } }
    let line: [String: Any] = ["file": (path as NSString).lastPathComponent, "windows": o.n, "top": top, "keys": k]
    print(String(data: try JSONSerialization.data(withJSONObject: line), encoding: .utf8)!)
  } catch {
    print("{\"file\": \"\(path)\", \"error\": \"\(error.localizedDescription)\"}")
  }
}
