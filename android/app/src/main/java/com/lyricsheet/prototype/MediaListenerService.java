package com.lyricsheet.prototype;

import android.service.notification.NotificationListenerService;

/**
 * Android only lets an app see and control what's playing if it has "notification access", which is
 * given to a service like this one. It is deliberately empty: Lyric Sheet never reads notifications.
 */
public class MediaListenerService extends NotificationListenerService {}
