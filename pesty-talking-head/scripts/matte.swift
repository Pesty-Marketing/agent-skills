// Person matte for a video using Apple Vision (on-device).
//   swift matte.swift <in.mp4> <out_mask.mp4> [quality: fast|balanced|accurate]
// Writes a grayscale mask video (white = person) at the source size and frame rate.
import AVFoundation
import Vision
import CoreImage

let args = CommandLine.arguments
guard args.count >= 3 else { print("usage: matte.swift in.mp4 out_mask.mp4 [fast|balanced|accurate]"); exit(1) }
let inURL = URL(fileURLWithPath: args[1]), outURL = URL(fileURLWithPath: args[2])
let q = args.count > 3 ? args[3] : "balanced"
try? FileManager.default.removeItem(at: outURL)

let asset = AVURLAsset(url: inURL)
guard let track = asset.tracks(withMediaType: .video).first else { print("No video track in \(args[1])"); exit(1) }
let size = track.naturalSize
let fps = track.nominalFrameRate
let reader = try AVAssetReader(asset: asset)
let out = AVAssetReaderTrackOutput(track: track, outputSettings: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA])
reader.add(out)
let writer = try AVAssetWriter(outputURL: outURL, fileType: .mp4)
let win = AVAssetWriterInput(mediaType: .video, outputSettings: [AVVideoCodecKey: AVVideoCodecType.h264, AVVideoWidthKey: Int(size.width), AVVideoHeightKey: Int(size.height),
  AVVideoCompressionPropertiesKey: [AVVideoAverageBitRateKey: 8_000_000]])
let adaptor = AVAssetWriterInputPixelBufferAdaptor(assetWriterInput: win, sourcePixelBufferAttributes: [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
  kCVPixelBufferWidthKey as String: Int(size.width), kCVPixelBufferHeightKey as String: Int(size.height)])
writer.add(win)
reader.startReading(); writer.startWriting(); writer.startSession(atSourceTime: .zero)

let req = VNGeneratePersonSegmentationRequest()
req.qualityLevel = q == "fast" ? .fast : (q == "accurate" ? .accurate : .balanced)
req.outputPixelFormat = kCVPixelFormatType_OneComponent8
let ctx = CIContext()
var n = 0
let t0 = Date()
while let sb = out.copyNextSampleBuffer() {
  guard let pb = CMSampleBufferGetImageBuffer(sb) else { continue }
  let pts = CMSampleBufferGetPresentationTimeStamp(sb)
  try VNImageRequestHandler(cvPixelBuffer: pb, options: [:]).perform([req])
  guard let mask = req.results?.first?.pixelBuffer else { continue }
  var m = CIImage(cvPixelBuffer: mask)
  m = m.transformed(by: CGAffineTransform(scaleX: size.width / m.extent.width, y: size.height / m.extent.height))
  var dst: CVPixelBuffer?
  CVPixelBufferPoolCreatePixelBuffer(nil, adaptor.pixelBufferPool!, &dst)
  ctx.render(m, to: dst!)
  while !win.isReadyForMoreMediaData { usleep(1000) }
  adaptor.append(dst!, withPresentationTime: pts)
  n += 1
}
win.markAsFinished()
let sem = DispatchSemaphore(value: 0)
writer.finishWriting { sem.signal() }
sem.wait()
print(String(format: "%d frames, %.1fs, %.1f fps processed (source %.1f fps), %@", n, Date().timeIntervalSince(t0), Double(n) / Date().timeIntervalSince(t0), fps, q))
