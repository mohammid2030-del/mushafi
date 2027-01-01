# Replace App Store screenshots from the store-assets branch (screenshots/<device>/<n>.png).
# MODE=inspect lists the editable version, its localizations and screenshot sets; MODE=upload replaces them.
require 'spaceship'
mode = ENV['MODE'] || 'inspect'
Spaceship::ConnectAPI.token = Spaceship::ConnectAPI::Token.create(key_id: ENV['ASC_KEY_ID'], issuer_id: ENV['ASC_ISSUER_ID'], key: File.read(ENV['ASC_KEY_PATH']))
app = Spaceship::ConnectAPI::App.find('com.mohammedasif.mushafi') or abort('app not found')
ios = Spaceship::ConnectAPI::Platform::IOS
# read-only: the review state of the latest versions
if mode == 'status'
  app.get_app_store_versions(filter: {platform: ios}, includes: 'build', limit: 3).each { |x| puts "status #{x.version_string} #{x.app_store_state} #{x.release_type} build #{x.build&.version}" }
  puts 'DONE'; exit
end
# Takes a version that still WAITS for review out of the queue, so that a newer build can be sent in its place. Only the
# version and the build named are touched; one that is already being reviewed, or approved, is left as it is.
if mode == 'withdraw'
  want, num = ENV['NEW_VERSION'].to_s, ENV['BUILD_NUMBER'].to_s
  x = app.get_app_store_versions(filter: {platform: ios}, includes: 'build', limit: 3).find { |y| y.version_string == want } or abort("no version #{want}")
  abort("build is #{x.build&.version}, not #{num}") unless num != '' && x.build&.version == num
  abort("not waiting for review: #{x.app_store_state}") unless x.app_store_state == 'WAITING_FOR_REVIEW'
  subs = app.get_in_progress_review_submissions(platform: ios)
  abort("#{subs.size} submissions in progress") unless subs.size == 1
  subs.first.cancel_submission
  state = nil
  20.times { sleep 6; state = app.get_app_store_versions(filter: {platform: ios}, limit: 3).find { |y| y.version_string == want }.app_store_state; break unless state == 'WAITING_FOR_REVIEW' }
  puts "withdrawn: #{want} (#{num}) is now #{state}"; puts 'DONE'; exit
end
v = app.get_edit_app_store_version(platform: ios)
if v.nil? && %w[upload metadata].include?(mode) && ENV['NEW_VERSION'].to_s != ''
  app.ensure_version!(ENV['NEW_VERSION'], platform: ios)
  v = app.get_edit_app_store_version(platform: ios)
end
require 'json'
NOTES = (ENV['WHATS_NEW_FILE'].to_s != '' && File.exist?(ENV['WHATS_NEW_FILE'])) ? JSON.parse(File.read(ENV['WHATS_NEW_FILE'])) : nil
NOTE_LANG = ->(loc) { {'ar-SA'=>'ar','fr-FR'=>'fr','fr-CA'=>'fr','ur-PK'=>'ur','bn-BD'=>'bn','tr'=>'tr','ru'=>'ru'}[loc] || 'en' }
if mode == 'testnotes'
  abort('no notes file') unless NOTES
  build = Spaceship::ConnectAPI::Build.all(app_id: app.id, version: ENV['NEW_VERSION'].to_s == '' ? nil : ENV['NEW_VERSION'], sort: '-uploadedDate', limit: 5).first or abort('no build found')
  puts "build #{build.app_version} (#{build.version}) #{build.processing_state}"
  have = build.get_beta_build_localizations rescue []
  {'en-US'=>'en','ar-SA'=>'ar'}.each do |loc, lg|
    text = NOTES[lg] or next
    begin
      if (l = have.find { |x| x.locale == loc })
        Spaceship::ConnectAPI.patch_beta_build_localizations(localization_id: l.id, attributes: {whatsNew: text})
      else
        Spaceship::ConnectAPI.post_beta_build_localizations(build_id: build.id, attributes: {locale: loc, whatsNew: text})
      end
      puts "what to test #{loc} ok"
    rescue => e
      puts "what to test #{loc} failed: #{e.message.to_s[0, 300]}"
    end
  end
  puts 'DONE'; exit
end
live = app.get_live_app_store_version(platform: ios) rescue nil
info = (app.fetch_edit_app_info || app.fetch_live_app_info) rescue nil
puts "store name/subtitle languages: #{info ? info.get_app_info_localizations.map { |l| "#{l.locale}(#{l.name})" }.join(', ') : '?'}"
puts "live version languages: #{live ? live.get_app_store_version_localizations.map(&:locale).join(', ') : '?'}"
if live && mode == 'inspect'
  live.get_app_store_version_localizations.each { |l| (l.get_app_screenshot_sets rescue []).each { |st| puts "  live #{l.locale} #{st.screenshot_display_type}: #{(st.app_screenshots||[]).size}" } }
end
if mode == 'inspect'
  types = (Spaceship::ConnectAPI::AppScreenshotSet::DisplayType::ALL rescue [])
  puts "display types (iPhone/iPad): #{types.grep(/IPHONE|IPAD|WATCH/).join(', ')}"
end
puts "live: #{live&.version_string} #{live&.app_store_state}"
abort('no editable version (create one in App Store Connect or pass NEW_VERSION)') unless v
puts "editable: #{v.version_string} #{v.app_store_state}"
if mode == 'inspect'
  v.get_app_store_version_localizations.each do |l|
    next if ENV['ONLY'].to_s != '' && ENV['ONLY'] != l.locale
    puts "  editable #{l.locale} whats_new: #{l.whats_new.to_s.lines.first.to_s.strip[0, 60]}"
    (l.get_app_screenshot_sets rescue []).each do |st|
      states = (st.app_screenshots || []).map { |x| x.asset_delivery_state && x.asset_delivery_state['state'] }
      errs = (st.app_screenshots || []).flat_map { |x| (x.asset_delivery_state && x.asset_delivery_state['errors']) || [] }
      puts "  editable #{l.locale} #{st.screenshot_display_type}: #{states.size} #{states.tally.inspect} #{errs.map { |e| e['description'] || e['code'] }.uniq.inspect}"
    end
  end
end
# Attach the checked build and send the version to App Review. releaseType MANUAL: approval alone never releases it.
if mode == 'submit'
  want, num = ENV['NEW_VERSION'].to_s, ENV['BUILD_NUMBER'].to_s
  abort('pass the version and the build') if want == '' || num == ''
  abort("the editable version is #{v.version_string}, not #{want}") unless v.version_string == want
  abort("not ready to submit: #{v.app_store_state}") unless %w[PREPARE_FOR_SUBMISSION DEVELOPER_REJECTED REJECTED METADATA_REJECTED].include?(v.app_store_state)
  build = Spaceship::ConnectAPI::Build.all(app_id: app.id, version: want, build_number: num, limit: 5).first or abort('no such build')
  abort("build is #{build.processing_state}") unless build.processing_state == 'VALID'
  v.get_app_store_version_localizations.each do |l|
    abort("no what's new in #{l.locale}") if l.whats_new.to_s.strip == ''
    bad = (l.get_app_screenshot_sets || []).flat_map { |st| st.app_screenshots || [] }.reject { |x| (x.asset_delivery_state || {})['state'] == 'COMPLETE' }
    abort("pictures not complete in #{l.locale}") unless bad.empty?
  end
  abort('a submission is already in progress') if app.get_in_progress_review_submission(platform: ios)
  begin
    v.update(attributes: {releaseType: 'MANUAL'}); v.select_build(build_id: build.id)
    v = app.get_edit_app_store_version(platform: ios)
    abort("release type is #{v.release_type}") unless v.release_type == 'MANUAL'
    puts "attached #{build.app_version} (#{build.version}), release type #{v.release_type}"
    sub = app.get_ready_review_submission(platform: ios, includes: 'items') || app.create_review_submission(platform: ios)
    abort('an open submission already holds items') unless (sub.items || []).empty?
    sub.add_app_store_version_to_review_items(app_store_version_id: v.id)
    sub.submit_for_review
  rescue => e
    abort("submit failed: #{e.message.to_s[0, 900]}")
  end
  sleep 8
  now = Spaceship::ConnectAPI::AppStoreVersion.get(app_store_version_id: v.id)
  puts "submitted: #{now.version_string} #{now.app_store_state}"; puts 'DONE'; exit
end
if mode == 'whatsnew'
  abort('no notes file') unless NOTES
  v.get_app_store_version_localizations.each do |l|
    text = NOTES[NOTE_LANG.(l.locale)] or next
    begin; l.update(attributes: {whatsNew: text}); puts "what's new #{l.locale} ok"; rescue => e; puts "what's new #{l.locale} failed: #{e.message.to_s[0, 200]}"; end
  end
  puts 'DONE'; exit
end
if mode == 'dump'
  require 'json'
  out = v.get_app_store_version_localizations.map { |l| {locale: l.locale, description: l.description, keywords: l.keywords, promotional_text: l.promotional_text, whats_new: l.whats_new, marketing_url: l.marketing_url, support_url: l.support_url} }
  puts 'JSON-BEGIN'; puts JSON.generate(out); puts 'JSON-END'; exit
end
if mode == 'metadata'
  require 'json'
  if ENV['NEW_VERSION'].to_s != '' && v.version_string != ENV['NEW_VERSION']
    v.update(attributes: {versionString: ENV['NEW_VERSION']}); puts "version #{v.version_string} -> #{ENV['NEW_VERSION']}"
  end
  meta = JSON.parse(File.read('shots/metadata.json'))
  v.get_app_store_version_localizations.each do |l|
    m = meta[l.locale] or (puts "skip #{l.locale} (no text)"; next)
    attrs = {description: m['description'], keywords: m['keywords'], promotionalText: m['promotional_text'], marketingUrl: m['marketing_url'], supportUrl: m['support_url']}
    attrs[:whatsNew] = m['whats_new']
    l.update(attributes: attrs); puts "metadata #{l.locale} ok"
  end
  puts 'DONE'; exit
end
DIMS = {[416,496]=>'Watch',[1206,2622]=>'iPhone-6.3',[1320,2868]=>'iPhone-6.9',[2064,2752]=>'iPad-13',[1398,2034]=>'iPhone-Duo-outer',[2007,2853]=>'iPhone-Duo-inner'}
TYPES = {'APP_WATCH_SERIES_10'=>'Watch','APP_IPHONE_67'=>'iPhone-6.9','APP_IPHONE_61'=>'iPhone-6.3','APP_IPAD_PRO_3GEN_129'=>'iPad-13','APP_IPHONE_DUO'=>'iPhone-Duo-inner'}
PICS = '*.{png,jpg}'
LANG_OF = ->(loc) { {'ar-SA'=>'ar','fr-FR'=>'fr','fr-CA'=>'fr','ur-PK'=>'ur','bn-BD'=>'bn','tr'=>'tr','ru'=>'ru'}[loc] || 'en' }
v.get_app_store_version_localizations.each do |loc|
  next if ENV['ONLY'].to_s != '' && ENV['ONLY'] != loc.locale
  sets = loc.get_app_screenshot_sets
  lg = LANG_OF.(loc.locale); docs = ENV['SHOTS_ROOT'].to_s != ''
  # source=docs is the light set: Arabic staged from docs, the others from docs/app-store-screenshots/<lang> (never the old dark set)
  root = lg == 'ar' ? (docs ? ENV['SHOTS_ROOT'] : 'shots/screenshots') : (docs ? "docs/app-store-screenshots/#{lg}" : "shots/screenshots_#{lg}")
  if mode == 'upload' && Dir[File.join(root, '*', PICS)].empty?
    puts "== #{loc.locale} (#{lg}): no pictures in #{root}, left as it is"; next
  end
  puts "== #{loc.locale} (#{lg})"
  done = []
  sets.each do |set|
    shots = set.app_screenshots || []
    dims = shots.map { |s| a = s.image_asset || {}; [a['width'], a['height']] }.uniq
    folder = TYPES[set.screenshot_display_type] || dims.map { |d| DIMS[d] }.compact.first
    puts "  #{set.screenshot_display_type}: #{shots.size} shots #{dims.inspect} -> #{folder.inspect}"
    if mode == 'upload' && folder.nil?
      shots.each(&:delete!); puts "    cleared old #{set.screenshot_display_type}"; next
    end
    next unless mode == 'upload' && folder
    if Dir[File.join(root, folder, PICS)].empty?
      puts "    no new pictures for #{folder}, left as it is"; done << folder; next
    end
    shots.each(&:delete!)
    Dir[File.join(root, folder, PICS)].sort_by { |f| File.basename(f).to_i }.each do |f|
      set.upload_screenshot(path: f, wait_for_processing: false); puts "    uploaded #{folder}/#{File.basename(f)}"
    end
    done << folder
  end
  next unless mode == 'upload'
  if NOTES && (text = NOTES[NOTE_LANG.(loc.locale)])
    begin; loc.update(attributes: {whatsNew: text}); puts "  what's new ok"; rescue => e; puts "  what's new failed: #{e.message.to_s[0, 200]}"; end
  end
  TYPES.each do |type, folder|
    next if done.include?(folder) || Dir[File.join(root, folder, PICS)].empty?
    set = begin
      loc.create_app_screenshot_set(attributes: { screenshotDisplayType: type })
    rescue => e
      puts "    cannot create #{type}: #{e.message.to_s[0, 300]}"; next
    end
    Dir[File.join(root, folder, PICS)].sort_by { |f| File.basename(f).to_i }.each do |f|
      set.upload_screenshot(path: f, wait_for_processing: false); puts "    new #{type} #{File.basename(f)}"
    end
  end
end
puts 'DONE'
