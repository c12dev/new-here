#!/usr/bin/env python3
"""Generate the dependency-free Xcode project from the source tree."""
from pathlib import Path
import hashlib, plistlib

root = Path(__file__).resolve().parent.parent
objects = {}
def ident(label): return hashlib.sha1(label.encode()).hexdigest()[:24].upper()
def add(label, isa, **fields):
    key = ident(label)
    objects[key] = dict(isa=isa, **fields)
    return key

def ref(path, kind):
    return add('file:'+path, 'PBXFileReference', lastKnownFileType=kind, path=path, sourceTree='<group>')
core = ref('Sources/NewHereCore/FileCreation.swift', 'sourcecode.swift')
app_sources = [ref('App/AppDelegate.swift','sourcecode.swift'), ref('App/ClipboardImage.swift','sourcecode.swift'), ref('App/FolderAccess.swift','sourcecode.swift'), ref('App/GlobalShortcut.swift','sourcecode.swift'), ref('App/FinderFolder.swift','sourcecode.swift'), core]
ext_sources = [ref('FinderExtension/FinderSync.swift', 'sourcecode.swift'), core]
app_product = add('product:app', 'PBXFileReference', explicitFileType='wrapper.application', path='New Here.app', sourceTree='BUILT_PRODUCTS_DIR')
ext_product = add('product:extension', 'PBXFileReference', explicitFileType='wrapper.app-extension', path='NewHereFinder.appex', sourceTree='BUILT_PRODUCTS_DIR')
products = add('products', 'PBXGroup', children=[app_product, ext_product], name='Products', sourceTree='<group>')
icon = ref('Assets/AppIcon.icns', 'image.icns')
main = add('main', 'PBXGroup', children=list(dict.fromkeys(app_sources+ext_sources))+[icon,products], sourceTree='<group>')

def configs(label, settings):
    entries = []
    for name in ['Debug','Release','Store']:
        s = dict(settings)
        if label == 'project': s.update(SWIFT_OPTIMIZATION_LEVEL='-Onone' if name=='Debug' else '-O', DEBUG_INFORMATION_FORMAT='dwarf' if name=='Debug' else 'dwarf-with-dsym', ENABLE_TESTABILITY='YES' if name=='Debug' else 'NO')
        if name == 'Store':
            s.update(CODE_SIGN_STYLE='Automatic', CODE_SIGN_IDENTITY='Apple Development', DEVELOPMENT_TEAM='8HN43DU2A9')
            if label == 'app': s.update(CODE_SIGN_ENTITLEMENTS='App/AppStore.entitlements', SWIFT_ACTIVE_COMPILATION_CONDITIONS='$(inherited) APP_STORE')
        entries.append(add(label+':'+name, 'XCBuildConfiguration', buildSettings=s, name=name))
    return add(label+':configs', 'XCConfigurationList', buildConfigurations=entries, defaultConfigurationIsVisible=0, defaultConfigurationName='Release')

project_configs = configs('project', dict(SWIFT_VERSION='5.0', MACOSX_DEPLOYMENT_TARGET='13.0', SDKROOT='macosx', CLANG_ENABLE_MODULES='YES', CODE_SIGN_STYLE='Manual', CODE_SIGN_IDENTITY='-', COMBINE_HIDPI_IMAGES='YES', MARKETING_VERSION='1.0.0', CURRENT_PROJECT_VERSION='1'))
app_configs = configs('app', dict(PRODUCT_BUNDLE_IDENTIFIER='com.t2digital.newhere', PRODUCT_NAME='New Here', PRODUCT_MODULE_NAME='NewHere', INFOPLIST_FILE='App/Info.plist', LD_RUNPATH_SEARCH_PATHS=['$(inherited)', '@executable_path/../Frameworks'], ENABLE_HARDENED_RUNTIME='YES', ASSETCATALOG_COMPILER_APPICON_NAME='AppIcon', GENERATE_INFOPLIST_FILE='NO'))
ext_configs = configs('extension', dict(PRODUCT_BUNDLE_IDENTIFIER='com.t2digital.newhere.finder', PRODUCT_NAME='NewHereFinder', PRODUCT_MODULE_NAME='NewHereFinder', INFOPLIST_FILE='FinderExtension/Info.plist', APPLICATION_EXTENSION_API_ONLY='YES', SKIP_INSTALL='YES', CODE_SIGN_ENTITLEMENTS='FinderExtension/Extension.entitlements', GENERATE_INFOPLIST_FILE='NO', LD_RUNPATH_SEARCH_PATHS=['$(inherited)', '@executable_path/../Frameworks', '@executable_path/../../../../Frameworks']))

def sourcephase(label, sources):
    files = [add(label+':build:'+f, 'PBXBuildFile', fileRef=f) for f in sources]
    return add(label+':sources', 'PBXSourcesBuildPhase', buildActionMask=2147483647, files=files, runOnlyForDeploymentPostprocessing=0)
ext_target = add('extension-target', 'PBXNativeTarget', buildConfigurationList=ext_configs, buildPhases=[sourcephase('extension',ext_sources)], buildRules=[], dependencies=[], name='NewHereFinder', productName='NewHereFinder', productReference=ext_product, productType='com.apple.product-type.app-extension')
proxy = add('extension-proxy', 'PBXContainerItemProxy', containerPortal=ident('project'), proxyType=1, remoteGlobalIDString=ext_target, remoteInfo='NewHereFinder')
dependency = add('extension-dependency', 'PBXTargetDependency', target=ext_target, targetProxy=proxy)
embedfile = add('embed-file', 'PBXBuildFile', fileRef=ext_product, settings=dict(ATTRIBUTES=['CodeSignOnCopy','RemoveHeadersOnCopy']))
embed = add('embed-phase', 'PBXCopyFilesBuildPhase', buildActionMask=2147483647, dstPath='', dstSubfolderSpec=13, files=[embedfile], name='Embed App Extensions', runOnlyForDeploymentPostprocessing=0)
privacy = ref('App/PrivacyInfo.xcprivacy', 'text.xml')
objects[main]['children'].append(privacy)
privacy_build = add('privacy-build', 'PBXBuildFile', fileRef=privacy)
icon_build = add('icon-build', 'PBXBuildFile', fileRef=icon)
resources = add('app-resources', 'PBXResourcesBuildPhase', buildActionMask=2147483647, files=[icon_build, privacy_build], runOnlyForDeploymentPostprocessing=0)
app_target = add('app-target', 'PBXNativeTarget', buildConfigurationList=app_configs, buildPhases=[sourcephase('app', app_sources), resources, embed], buildRules=[], dependencies=[dependency], name='NewHere', productName='New Here', productReference=app_product, productType='com.apple.product-type.application')
project = add('project', 'PBXProject', attributes=dict(LastSwiftUpdateCheck='2700', LastUpgradeCheck='2700'), buildConfigurationList=project_configs, compatibilityVersion='Xcode 14.0', developmentRegion='en', hasScannedForEncodings=0, knownRegions=['en','Base'], mainGroup=main, productRefGroup=products, projectDirPath='', projectRoot='', targets=[app_target,ext_target])
xcode = root/'NewHere.xcodeproj'
xcode.mkdir(exist_ok=True)
with (xcode/'project.pbxproj').open('wb') as f: plistlib.dump(dict(archiveVersion='1', classes={}, objectVersion='56', objects=objects, rootObject=project), f, sort_keys=False)
scheme = xcode/'xcshareddata'/'xcschemes'
scheme.mkdir(parents=True,exist_ok=True)
(scheme/'NewHere.xcscheme').write_text(f'''<?xml version="1.0" encoding="UTF-8"?>
<Scheme LastUpgradeVersion="2700" version="1.3"><BuildAction parallelizeBuildables="YES" buildImplicitDependencies="YES"><BuildActionEntries><BuildActionEntry buildForTesting="YES" buildForRunning="YES" buildForProfiling="YES" buildForArchiving="YES" buildForAnalyzing="YES"><BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="{app_target}" BuildableName="New Here.app" BlueprintName="NewHere" ReferencedContainer="container:NewHere.xcodeproj"/></BuildActionEntry></BuildActionEntries></BuildAction><LaunchAction buildConfiguration="Debug" selectedDebuggerIdentifier="Xcode.DebuggerFoundation.Debugger.LLDB" selectedLauncherIdentifier="Xcode.IDEFoundation.Launcher.LLDB" launchStyle="0"><BuildableProductRunnable runnableDebuggingMode="0"><BuildableReference BuildableIdentifier="primary" BlueprintIdentifier="{app_target}" BuildableName="New Here.app" BlueprintName="NewHere" ReferencedContainer="container:NewHere.xcodeproj"/></BuildableProductRunnable></LaunchAction><ArchiveAction buildConfiguration="Release" revealArchiveInOrganizer="YES"/></Scheme>''')
(scheme/'NewHereStore.xcscheme').write_text((scheme/'NewHere.xcscheme').read_text().replace('buildConfiguration="Release"', 'buildConfiguration="Store"').replace('buildConfiguration="Debug"', 'buildConfiguration="Store"'))
base = dict(CFBundleDevelopmentRegion='en', CFBundleExecutable='$(EXECUTABLE_NAME)', CFBundleIdentifier='$(PRODUCT_BUNDLE_IDENTIFIER)', CFBundleInfoDictionaryVersion='6.0', CFBundleName='$(PRODUCT_NAME)', CFBundleShortVersionString='$(MARKETING_VERSION)', CFBundleVersion='$(CURRENT_PROJECT_VERSION)', LSMinimumSystemVersion='$(MACOSX_DEPLOYMENT_TARGET)')
app = dict(base, CFBundlePackageType='APPL', CFBundleDisplayName='New Here', CFBundleIconFile='AppIcon', NSHighResolutionCapable=True, NSPrincipalClass='NSApplication', LSApplicationCategoryType='public.app-category.productivity', NSHumanReadableCopyright='Copyright © 2026 T2 Digital Solutions LLC', ITSAppUsesNonExemptEncryption=False, NSAppleEventsUsageDescription='New Here reads the folder in your front Finder window so toolbar and shortcut actions can create files there, including iCloud folders.', CFBundleURLTypes=[dict(CFBundleURLName='com.t2digital.newhere.create', CFBundleURLSchemes=['newhere'], CFBundleTypeRole='Editor')])
app['NSServices'] = [dict(NSMenuItem={'default': 'New Here…'}, NSMessage='createFromFinder', NSPortName='New Here', NSSendTypes=['public.file-url', 'NSFilenamesPboardType'], NSRequiredContext={'NSApplicationIdentifier': 'com.apple.finder'})]
ext = dict(base, CFBundlePackageType='XPC!', LSUIElement=True, CFBundleDisplayName='New Here', NSExtension=dict(NSExtensionAttributes={}, NSExtensionPointIdentifier='com.apple.FinderSync', NSExtensionPrincipalClass='$(PRODUCT_MODULE_NAME).FinderSync'))
for path, data in [('App/Info.plist',app),('FinderExtension/Info.plist',ext),('FinderExtension/Extension.entitlements',{'com.apple.security.app-sandbox':True})]:
    with (root/path).open('wb') as f: plistlib.dump(data,f)
print(xcode)
