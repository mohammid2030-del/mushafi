import Foundation

// Makes one film with the app's own StudioRenderer on a Mac: studio-check spec.json assets out.mp4 (see ios.yml, action = check)
let a = CommandLine.arguments
let spec = try JSONDecoder().decode(StudioSpec.self, from: Data(contentsOf: URL(fileURLWithPath: a[1])))
let started = Date()
let renderer = try StudioRenderer(spec, assets: URL(fileURLWithPath: a[2]))
try renderer.render(to: URL(fileURLWithPath: a[3]))
print("made \(spec.W)x\(spec.H), \(spec.dur) s, in \(Date().timeIntervalSince(started)) s")
