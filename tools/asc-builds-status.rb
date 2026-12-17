# Read-only: lists the latest builds and their processing / TestFlight state.
require 'spaceship'
Spaceship::ConnectAPI.token = Spaceship::ConnectAPI::Token.create(key_id: ENV['ASC_KEY_ID'], issuer_id: ENV['ASC_ISSUER_ID'], key: File.read(ENV['ASC_KEY_PATH']))
app = Spaceship::ConnectAPI::App.find('com.mohammedasif.mushafi')
builds = Spaceship::ConnectAPI::Build.all(app_id: app.id, sort: '-uploadedDate', limit: 5, includes: 'preReleaseVersion,buildBetaDetail')
builds.first(5).each do |b|
  d = b.build_beta_detail
  puts [b.pre_release_version&.version, b.version, b.processing_state, b.uploaded_date, b.expired ? 'expired' : '',
        "internal=#{d&.internal_build_state}", "external=#{d&.external_build_state}",
        "encryption=#{b.uses_non_exempt_encryption.inspect}"].join(' | ')
end
b = builds.first
puts "--- latest #{b.version} id=#{b.id}"
begin
  r = Spaceship::ConnectAPI.get_build_beta_details(filter: { build: b.id })
  puts "betaDetails: #{r.body['data'].map { |x| x['attributes'] }.inspect}"
rescue => e
  puts "betaDetails error: #{e.message}"
end
begin
  r = Spaceship::ConnectAPI.tunes_request_client.get("builds/#{b.id}/betaGroups")
  puts "groups: #{r.body['data'].map { |g| g['attributes']['name'] }.inspect}"
rescue => e
  puts "groups error: #{e.message}"
end
prev = builds[1]
r = Spaceship::ConnectAPI.tunes_request_client.get("builds/#{prev.id}/betaGroups") rescue nil
puts "prev groups: #{r&.body&.dig('data')&.map { |g| g['attributes']['name'] }.inspect}"
