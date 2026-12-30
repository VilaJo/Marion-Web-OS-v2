// La chochonade — application macOS.
// Prépare l'installation (setup.sh prepare), lance le serveur local (setup.sh serve),
// ouvre le navigateur, et arrête le serveur quand on quitte l'app (Cmd+Q).
#import <Cocoa/Cocoa.h>

@interface AppDelegate : NSObject <NSApplicationDelegate>
@property(strong) NSWindow *window;
@property(strong) NSTextField *label;
@property(strong) NSTask *server;
@property(strong) NSURL *url;
@property BOOL ready;
@property BOOL quitting;
@end

@implementation AppDelegate

- (NSString *)supportFile:(NSString *)name {
    NSString *path = NSProcessInfo.processInfo.environment[@"HOME"] ?: NSHomeDirectory();
    return [[path stringByAppendingPathComponent:@"Library/Application Support/Eonora Tech OS"] stringByAppendingPathComponent:name];
}

- (NSTask *)taskFor:(NSString *)action {
    NSTask *task = [NSTask new];
    task.executableURL = [NSURL fileURLWithPath:@"/bin/bash"];
    task.arguments = @[ @"--noprofile", @"--norc", [NSBundle.mainBundle pathForResource:@"setup" ofType:@"sh"], action ];
    NSMutableDictionary *env = [NSProcessInfo.processInfo.environment mutableCopy];
    env[@"EONORA_BUNDLE"] = NSBundle.mainBundle.bundlePath;
#if defined(__arm64__)
    env[@"EONORA_ARCH"] = @"arm64";
#else
    env[@"EONORA_ARCH"] = @"x86_64";
#endif
    task.environment = env;
    task.standardInput = NSFileHandle.fileHandleWithNullDevice;
    return task;
}

- (void)status:(NSString *)text {
    dispatch_async(dispatch_get_main_queue(), ^{ self.label.stringValue = text; });
}

- (void)alert:(NSString *)title text:(NSString *)text {
    [NSApp activateIgnoringOtherApps:YES];
    NSAlert *alert = [NSAlert new];
    alert.messageText = title;
    alert.informativeText = text;
    [alert runModal];
}

- (void)fail:(NSString *)fallback {
    NSString *text = [NSString stringWithContentsOfFile:[self supportFile:@"last-error.txt"] encoding:NSUTF8StringEncoding error:nil];
    dispatch_async(dispatch_get_main_queue(), ^{
        if (self.quitting) return;
        [self.window orderOut:nil];
        [self alert:@"La chochonade n'a pas pu s'ouvrir" text:text.length ? text : fallback];
        [NSApp terminate:nil];
    });
}

- (void)buildUI {
    NSMenu *bar = [NSMenu new], *menu = [NSMenu new];
    NSMenuItem *root = [NSMenuItem new];
    [bar addItem:root];
    root.submenu = menu;
    [menu addItemWithTitle:@"Ouvrir La chochonade dans le navigateur" action:@selector(openApp:) keyEquivalent:@"o"];
    [menu addItem:NSMenuItem.separatorItem];
    [menu addItemWithTitle:@"Quitter La chochonade" action:@selector(terminate:) keyEquivalent:@"q"];
    NSApp.mainMenu = bar;

    self.window = [[NSWindow alloc] initWithContentRect:NSMakeRect(0, 0, 400, 120)
                                              styleMask:NSWindowStyleMaskTitled
                                                backing:NSBackingStoreBuffered defer:NO];
    self.window.title = @"La chochonade";
    self.window.releasedWhenClosed = NO;
    NSProgressIndicator *bars = [[NSProgressIndicator alloc] initWithFrame:NSMakeRect(24, 36, 352, 20)];
    bars.indeterminate = YES;
    [bars startAnimation:nil];
    self.label = [NSTextField labelWithString:@"Ouverture…"];
    self.label.frame = NSMakeRect(24, 66, 352, 22);
    [self.window.contentView addSubview:bars];
    [self.window.contentView addSubview:self.label];
    [self.window center];
    [self.window makeKeyAndOrderFront:nil];
    [NSApp activateIgnoringOtherApps:YES];
}

- (void)openApp:(id)sender {
    if (!self.ready) return;
    if (NSProcessInfo.processInfo.environment[@"EONORA_NO_BROWSER"]) return;
    [NSWorkspace.sharedWorkspace openURL:self.url];
}

- (BOOL)serverAnswers {
    NSURL *url = [self.url URLByAppendingPathComponent:@"api/v1/version"];
    NSURLRequest *req = [NSURLRequest requestWithURL:url cachePolicy:NSURLRequestReloadIgnoringLocalCacheData timeoutInterval:2];
    dispatch_semaphore_t done = dispatch_semaphore_create(0);
    __block BOOL ok = NO;
    [[NSURLSession.sharedSession dataTaskWithRequest:req completionHandler:^(NSData *data, NSURLResponse *res, NSError *err) {
        id json = data ? [NSJSONSerialization JSONObjectWithData:data options:0 error:nil] : nil;
        ok = [json isKindOfClass:NSDictionary.class] && json[@"version"] != nil;
        dispatch_semaphore_signal(done);
    }] resume];
    dispatch_semaphore_wait(done, dispatch_time(DISPATCH_TIME_NOW, 3 * NSEC_PER_SEC));
    return ok;
}

- (void)start {
    [self status:@"Préparation… (la première fois peut prendre une minute)"];
    NSTask *prepare = [self taskFor:@"prepare"];
    if (![prepare launchAndReturnError:nil]) return [self fail:@"Installation incomplète. Télécharge à nouveau l'application."];
    [prepare waitUntilExit];
    if (prepare.terminationStatus == 20) {  // installée dans Applications : on passe la main
        dispatch_async(dispatch_get_main_queue(), ^{ [NSApp terminate:nil]; });
        return;
    }
    if (prepare.terminationStatus != 0) return [self fail:@"La préparation a échoué."];

    [self status:@"Démarrage…"];
    NSTask *server = [self taskFor:@"serve"];
    if (![server launchAndReturnError:nil]) return [self fail:@"Le serveur n'a pas démarré."];
    self.server = server;
    for (int i = 0; i < 180 && server.running && !self.quitting; i++) {
        if ([self serverAnswers] && server.running) {
            dispatch_async(dispatch_get_main_queue(), ^{
                self.ready = YES;
                [self.window orderOut:nil];
                [self openApp:nil];
                NSString *path = [self supportFile:@"notice.txt"];
                NSString *notice = [NSString stringWithContentsOfFile:path encoding:NSUTF8StringEncoding error:nil];
                if (notice.length) {
                    [NSFileManager.defaultManager removeItemAtPath:path error:nil];
                    [self alert:@"À lire" text:notice];
                }
            });
            [server waitUntilExit];
            return [self fail:@"La chochonade s'est arrêtée. Rouvre l'application. Si cela se répète, contacte Johan."];
        }
        [NSThread sleepForTimeInterval:0.5];
    }
    [self fail:@"Le serveur n'a pas répondu. Contacte Johan."];
}

- (void)applicationDidFinishLaunching:(NSNotification *)note {
    NSString *port = NSProcessInfo.processInfo.environment[@"MARION_PORT"] ?: @"5003";
    self.url = [NSURL URLWithString:[@"http://127.0.0.1:" stringByAppendingString:port]];
    [self buildUI];
    dispatch_async(dispatch_get_global_queue(QOS_CLASS_USER_INITIATED, 0), ^{ [self start]; });
}

- (BOOL)applicationShouldHandleReopen:(NSApplication *)app hasVisibleWindows:(BOOL)visible {
    [self openApp:nil];
    return YES;
}

- (void)applicationWillTerminate:(NSNotification *)note {
    self.quitting = YES;
    if (self.server.running) {
        [self.server terminate];
        [self.server waitUntilExit];
    }
}

@end

int main(int argc, const char **argv) {
    @autoreleasepool {
        AppDelegate *delegate = [AppDelegate new];
        // Fermeture propre aussi sur SIGTERM : le serveur ne doit pas rester orphelin.
        signal(SIGTERM, SIG_IGN);
        dispatch_source_t term = dispatch_source_create(DISPATCH_SOURCE_TYPE_SIGNAL, SIGTERM, 0, dispatch_get_main_queue());
        dispatch_source_set_event_handler(term, ^{ [NSApp terminate:nil]; });
        dispatch_resume(term);
        NSApplication.sharedApplication.delegate = delegate;
        [NSApp setActivationPolicy:NSApplicationActivationPolicyRegular];
        [NSApp run];
    }
    return 0;
}
