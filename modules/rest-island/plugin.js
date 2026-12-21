const { withInfoPlist, withXcodeProject } = require('expo/config-plugins');
const fs = require('fs');
const path = require('path');

// Adds the widget extension that draws the rest timer. It shares no App Group with the app on purpose:
// SideStore renames those when signing, and everything the island needs travels in its content state.
const TARGET = 'RestIslandWidget';
const FILES = ['ios/RestAttributes.swift', 'widget/RestIslandWidget.swift'];
const PLIST = `<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
  <key>NSExtension</key>
  <dict>
    <key>NSExtensionPointIdentifier</key>
    <string>com.apple.widgetkit-extension</string>
  </dict>
</dict>
</plist>
`;

module.exports = function withRestIsland(config) {
  config = withInfoPlist(config, (c) => {
    c.modResults.NSSupportsLiveActivities = true;
    return c;
  });
  return withXcodeProject(config, (c) => {
    const project = c.modResults;
    if (project.pbxTargetByName(TARGET)) return c;

    const dir = path.join(c.modRequest.platformProjectRoot, TARGET);
    fs.mkdirSync(dir, { recursive: true });
    fs.writeFileSync(path.join(dir, 'Info.plist'), PLIST);
    const names = FILES.map((f) => path.basename(f));
    FILES.forEach((f, i) => fs.copyFileSync(path.join(__dirname, f), path.join(dir, names[i])));

    const group = project.addPbxGroup([...names, 'Info.plist'], TARGET, TARGET);
    project.addToPbxGroup(group.uuid, project.getFirstProject().firstProject.mainGroup);

    // Without these sections the xcode package silently skips the app → extension dependency.
    const objects = project.hash.project.objects;
    objects.PBXTargetDependency ??= {};
    objects.PBXContainerItemProxy ??= {};
    const target = project.addTarget(TARGET, 'app_extension', TARGET, `${c.ios.bundleIdentifier}.${TARGET}`);
    project.addBuildPhase(names, 'PBXSourcesBuildPhase', 'Sources', target.uuid);
    project.addBuildPhase([], 'PBXFrameworksBuildPhase', 'Frameworks', target.uuid);

    const list = project.pbxXCConfigurationList()[target.pbxNativeTarget.buildConfigurationList];
    for (const { value } of list.buildConfigurations) {
      Object.assign(project.pbxXCBuildConfigurationSection()[value].buildSettings, {
        INFOPLIST_FILE: `${TARGET}/Info.plist`,
        GENERATE_INFOPLIST_FILE: 'YES',
        INFOPLIST_KEY_CFBundleDisplayName: '"Libreta Gym"',
        MARKETING_VERSION: c.version,
        CURRENT_PROJECT_VERSION: c.ios.buildNumber ?? '1',
        IPHONEOS_DEPLOYMENT_TARGET: '16.4',
        SWIFT_VERSION: '5.0',
        TARGETED_DEVICE_FAMILY: '"1"',
        APPLICATION_EXTENSION_API_ONLY: 'YES',
        SKIP_INSTALL: 'YES',
      });
    }
    return c;
  });
};
