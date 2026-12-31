import UIKit
import Capacitor

class SceneDelegate: UIResponder, UIWindowSceneDelegate {
    var window: UIWindow?

    func scene(_ scene: UIScene, willConnectTo session: UISceneSession, options connectionOptions: UIScene.ConnectionOptions) {
        guard let windowScene = scene as? UIWindowScene else { return }

        window = UIWindow(windowScene: windowScene)
        window?.rootViewController = LyricBridgeViewController()
        window?.makeKeyAndVisible()

        SceneDelegateProxy.shared.scene(scene, willConnectTo: session, options: connectionOptions)

        // opened by the "New Song" Home Screen action or a lyricsheet://new link
        if connectionOptions.shortcutItem?.type == "new-song" || connectionOptions.urlContexts.contains(where: { isNewSongLink($0.url) }) {
            requestNewSong()
        }
    }

    func scene(_ scene: UIScene, openURLContexts URLContexts: Set<UIOpenURLContext>) {
        SceneDelegateProxy.shared.scene(scene, openURLContexts: URLContexts)
        if URLContexts.contains(where: { isNewSongLink($0.url) }) { requestNewSong() }
    }

    func windowScene(_ windowScene: UIWindowScene, performActionFor shortcutItem: UIApplicationShortcutItem,
                     completionHandler: @escaping (Bool) -> Void) {
        let known = shortcutItem.type == "new-song"
        if known { requestNewSong() }
        completionHandler(known)
    }

    private func isNewSongLink(_ url: URL) -> Bool {
        return url.scheme?.lowercased() == "lyricsheet" && url.host?.lowercased() == "new"
    }

    // The page takes the request itself (AppActions.takeNewSong) once it has loaded its songs; if it's
    // already running it's told to look right away.
    private func requestNewSong() {
        AppActionsPlugin.newSongPending = true
        let bridge = (window?.rootViewController as? CAPBridgeViewController)?.bridge
        bridge?.webView?.evaluateJavaScript("window.lyricLaunch && window.lyricLaunch()", completionHandler: nil)
    }

    func scene(_ scene: UIScene, continue userActivity: NSUserActivity) {
        SceneDelegateProxy.shared.scene(scene, continue: userActivity)
    }
}

/// Small app-level actions for the page: a waiting "New Song" request, and keeping the screen on
/// (Recording mode).
@objc(AppActionsPlugin)
public class AppActionsPlugin: CAPPlugin, CAPBridgedPlugin {
    public let identifier = "AppActionsPlugin"
    public let jsName = "AppActions"
    public let pluginMethods: [CAPPluginMethod] = [
        CAPPluginMethod(name: "takeNewSong", returnType: CAPPluginReturnPromise),
        CAPPluginMethod(name: "keepAwake", returnType: CAPPluginReturnPromise)
    ]
    static var newSongPending = false

    @objc func takeNewSong(_ call: CAPPluginCall) {
        DispatchQueue.main.async {
            let pending = AppActionsPlugin.newSongPending
            AppActionsPlugin.newSongPending = false
            call.resolve(["pending": pending])
        }
    }

    @objc func keepAwake(_ call: CAPPluginCall) {
        let on = call.getBool("on") ?? false
        DispatchQueue.main.async {
            UIApplication.shared.isIdleTimerDisabled = on
            call.resolve()
        }
    }
}
