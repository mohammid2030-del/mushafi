# TEMPORARY (removed after use): App Store submission of 3.1.75 with the TestFlight build 237.149.
# MODE=check reads only. MODE=submit creates/uses the 3.1.75 version, sets What's New from
# docs/release-notes/3.1.75, attaches build 237.149 and submits it for review. Nothing else changes.
require 'spaceship'; require 'json'
$stdout.sync = true
mode = ENV['MODE'] || 'check'
VER = '3.1.75'; BUILD = '237.149'
Spaceship::ConnectAPI.token = Spaceship::ConnectAPI::Token.create(key_id: ENV['ASC_KEY_ID'], issuer_id: ENV['ASC_ISSUER_ID'], key: File.read(ENV['ASC_KEY_PATH']))
app = Spaceship::ConnectAPI::App.find('com.mohammedasif.mushafi') or abort('app not found')
ios = Spaceship::ConnectAPI::Platform::IOS
LANG = ->(loc) { loc.split('-').first.downcase }
notes = Dir['docs/release-notes/3.1.75/*.txt'].to_h { |f| [File.basename(f, '.txt'), File.read(f).strip] }
puts "notes: #{notes.keys.sort.join(',')}"

live = app.get_live_app_store_version(platform: ios) rescue nil
puts "live: #{live&.version_string} state=#{live&.app_store_state} release=#{live&.release_type}"
v = app.get_edit_app_store_version(platform: ios)
puts "editable: #{v ? "#{v.version_string} state=#{v.app_store_state} release=#{v.release_type}" : 'none'}"
b = Spaceship::ConnectAPI::Build.all(app_id: app.id, version: VER, build_number: BUILD, limit: 5).find { |x| x.version == BUILD } or abort("build #{BUILD} not found")
puts "build: #{b.app_version} (#{b.version}) #{b.processing_state} expired=#{b.expired} encryption=#{b.uses_non_exempt_encryption.inspect}"
abort('build not VALID') unless b.processing_state == 'VALID'
if v
  sel = (v.get_build rescue nil)
  puts "editable build: #{sel ? sel.version : 'none'}"
  v.get_app_store_version_localizations.each { |l| puts "  #{l.locale}: whatsNew=#{l.whats_new.to_s.lines.first.to_s.strip[0,50].inspect} -> notes[#{LANG.(l.locale)}]=#{notes.key?(LANG.(l.locale))}" }
end
subs = (app.get_review_submissions(filter: {platform: ios}) rescue [])
subs.first(3).each { |s| puts "review submission: #{s.id} state=#{s.state} submitted=#{s.submitted_date}" }
[['live', (app.fetch_live_app_info rescue nil)], ['edit', (app.fetch_edit_app_info rescue nil)]].each do |tag, ai|
  next puts("appInfo #{tag}: none") unless ai
  puts "appInfo #{tag} #{ai.id[0,8]} state=#{ai.app_store_state}"
  ai.get_app_info_localizations.each { |l| puts "  #{l.locale}: privacyPolicyUrl=#{l.privacy_policy_url.inspect} privacyChoicesUrl=#{l.privacy_choices_url.inspect} privacyPolicyText=#{l.privacy_policy_text.to_s[0,30].inspect}" }
end
if mode != 'submit'
  puts 'CHECK DONE (nothing changed)'; exit
end

if v.nil?
  app.ensure_version!(VER, platform: ios); v = app.get_edit_app_store_version(platform: ios)
  puts "created version #{v.version_string}"
elsif v.version_string == '3.1.74'
  # 3.1.74 was prepared (screenshots, metadata) but never submitted; 3.1.75 contains it. Keep everything, rename.
  v.update(attributes: {versionString: VER}); v = app.get_edit_app_store_version(platform: ios)
  puts "version 3.1.74 -> #{v.version_string} (screenshots and metadata kept)"
elsif v.version_string != VER
  abort("editable version is #{v.version_string}, not #{VER}: stopping")
end
v.select_build(build_id: b.id); puts "build #{BUILD} attached"
v.get_app_store_version_localizations.each do |l|
  text = notes[LANG.(l.locale)] || notes['en']
  l.update(attributes: {whatsNew: text}); puts "whatsNew #{l.locale} <- #{notes.key?(LANG.(l.locale)) ? LANG.(l.locale) : 'en'} (#{text.size} chars)"
end
s = app.get_ready_review_submission(platform: ios) || app.create_review_submission(platform: ios)
begin
  s.add_app_store_version_to_review_items(app_store_version_id: v.id)
  s = s.submit_for_review
rescue Spaceship::UnexpectedResponse => e
  puts "NOT SUBMITTED: #{e.message}"
  info = (e.respond_to?(:error_info) ? e.error_info : nil)
  puts JSON.pretty_generate(info) rescue puts(info.inspect)
  exit 1
end
puts "SUBMITTED: review submission #{s.id} state=#{s.state}"
v = app.get_edit_app_store_version(platform: ios) || v
puts "version #{v.version_string} state=#{v.app_store_state} release=#{v.release_type}"
