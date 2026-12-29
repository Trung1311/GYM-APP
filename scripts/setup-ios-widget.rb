require 'xcodeproj'
require 'fileutils'

project_path = File.expand_path('../ios/App/App.xcodeproj', __dir__)
info_plist_path = File.expand_path('../ios/App/App/Info.plist', __dir__)

project = Xcodeproj::Project.open(project_path)
app_target = project.targets.find { |t| t.name == 'App' }
raise 'App target not found' unless app_target

# 1. Enable Live Activities in App/Info.plist
info_plist = Xcodeproj::Plist.read_from_path(info_plist_path)
info_plist['NSSupportsLiveActivities'] = true
Xcodeproj::Plist.write_to_path(info_plist, info_plist_path)

# Helper to add file once
def ensure_file_ref(group, path)
  existing = group.files.find { |f| f.path == path || f.real_path.to_s == File.expand_path(path, group.real_path.to_s) }
  existing || group.new_file(path)
end

def ensure_in_phase(phase, file_ref)
  return if phase.files_references.include?(file_ref)
  phase.add_file_reference(file_ref)
end

app_group = project.main_group.find_subpath('App', true)
shared_group = project.main_group.find_subpath('Shared', false) || project.main_group.new_group('Shared', 'Shared')
widget_group = project.main_group.find_subpath('RestTimerWidget', false) || project.main_group.new_group('RestTimerWidget', 'RestTimerWidget')

# 2. Add plugin Swift files & alarm sound to App target
attrs_ref = ensure_file_ref(shared_group, 'RestTimerAttributes.swift')
plugin_ref = ensure_file_ref(app_group, 'RestTimerPlugin.swift')
vc_ref = ensure_file_ref(app_group, 'CustomViewController.swift')
wav_ref = ensure_file_ref(app_group, 'rest_alarm.wav')

ensure_in_phase(app_target.source_build_phase, attrs_ref)
ensure_in_phase(app_target.source_build_phase, plugin_ref)
ensure_in_phase(app_target.source_build_phase, vc_ref)
ensure_in_phase(app_target.resources_build_phase, wav_ref)

# 3. Create or update RestTimerWidgetExtension target
widget_name = 'RestTimerWidgetExtension'
widget_target = project.targets.find { |t| t.name == widget_name }
unless widget_target
  widget_target = project.new_target(:app_extension, widget_name, :ios, '16.2')
end

widget_swift_ref = ensure_file_ref(widget_group, 'RestTimerLiveActivity.swift')
ensure_file_ref(widget_group, 'Info.plist')

ensure_in_phase(widget_target.source_build_phase, attrs_ref)
ensure_in_phase(widget_target.source_build_phase, widget_swift_ref)

widget_target.build_configurations.each do |config|
  s = config.build_settings
  s['PRODUCT_NAME'] = widget_name
  s['PRODUCT_BUNDLE_IDENTIFIER'] = 'com.sotapgym.app.RestTimerWidget'
  s['INFOPLIST_FILE'] = 'RestTimerWidget/Info.plist'
  s['IPHONEOS_DEPLOYMENT_TARGET'] = '16.2'
  s['SWIFT_VERSION'] = '5.0'
  s['TARGETED_DEVICE_FAMILY'] = '1,2'
  s['GENERATE_INFOPLIST_FILE'] = 'NO'
  s['CURRENT_PROJECT_VERSION'] = '1'
  s['MARKETING_VERSION'] = '1.0'
  s['SKIP_INSTALL'] = 'YES'
  s['APPLICATION_EXTENSION_API_ONLY'] = 'YES'
  s['CODE_SIGN_STYLE'] = 'Automatic'
  s['LD_RUNPATH_SEARCH_PATHS'] = [
    '$(inherited)',
    '@executable_path/Frameworks',
    '@executable_path/../../Frameworks'
  ]
end

# 4. Embed widget extension inside App.app/PlugIns
app_target.add_dependency(widget_target) unless app_target.dependencies.any? { |d| d.target == widget_target }
embed_phase = app_target.copy_files_build_phases.find { |p| p.name == 'Embed Foundation Extensions' }
unless embed_phase
  embed_phase = app_target.new_copy_files_build_phase('Embed Foundation Extensions')
  embed_phase.dst_subfolder_spec = '13' # PlugIns
end
unless embed_phase.files_references.include?(widget_target.product_reference)
  build_file = embed_phase.add_file_reference(widget_target.product_reference)
  build_file.settings = { 'ATTRIBUTES' => ['RemoveHeadersOnCopy'] }
end

# Ensure SwiftUI & WidgetKit frameworks linked cleanly if needed
project.save
puts "Configured #{widget_name} and RestTimerPlugin successfully."
