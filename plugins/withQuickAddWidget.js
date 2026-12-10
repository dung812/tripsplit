/**
 * Config plugin: widget màn hình chính "Thêm khoản chi" (Android), viết bằng native thuần.
 * Không có JS chạy nền: widget chỉ là một nút, bấm vào mở deep link `tripsplit://quick`
 * (xử lý ở src/app/quick.tsx). Vì vậy không phụ thuộc kiến trúc React Native (New Architecture / bridgeless).
 * Màu cố định theo bảng "Sổ cái lặng" (saffron #F2B84B + mực #0B0D12) vì widget nằm ngoài app, không dùng được theme.
 */
const fs = require('fs');
const path = require('path');
const { withAndroidManifest, withDangerousMod, AndroidConfig } = require('expo/config-plugins');

const PROVIDER = 'QuickAddWidgetProvider';
const SCHEME_URI = 'tripsplit://quick';

const kotlin = (pkg) => `package ${pkg}

import android.app.PendingIntent
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.Context
import android.content.Intent
import android.net.Uri
import android.widget.RemoteViews

/** Nút "Thêm khoản chi": bấm để mở app tại ô nhập nhanh của chuyến đang đi. */
class ${PROVIDER} : AppWidgetProvider() {
  override fun onUpdate(context: Context, appWidgetManager: AppWidgetManager, appWidgetIds: IntArray) {
    val intent = Intent(Intent.ACTION_VIEW, Uri.parse("${SCHEME_URI}")).apply {
      setPackage(context.packageName)
      addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_CLEAR_TOP)
    }
    val pending = PendingIntent.getActivity(
      context,
      0,
      intent,
      PendingIntent.FLAG_UPDATE_CURRENT or PendingIntent.FLAG_IMMUTABLE
    )
    for (id in appWidgetIds) {
      val views = RemoteViews(context.packageName, R.layout.quick_add_widget)
      views.setOnClickPendingIntent(R.id.quick_add_root, pending)
      appWidgetManager.updateAppWidget(id, views)
    }
  }
}
`;

const LAYOUT = `<?xml version="1.0" encoding="utf-8"?>
<LinearLayout xmlns:android="http://schemas.android.com/apk/res/android"
    android:id="@+id/quick_add_root"
    android:layout_width="match_parent"
    android:layout_height="match_parent"
    android:background="@drawable/quick_add_widget_bg"
    android:gravity="center"
    android:orientation="horizontal"
    android:padding="8dp">

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:text="+"
        android:textColor="#0B0D12"
        android:textSize="28sp"
        android:textStyle="bold" />

    <TextView
        android:layout_width="wrap_content"
        android:layout_height="wrap_content"
        android:layout_marginStart="8dp"
        android:text="Khoản chi"
        android:textColor="#0B0D12"
        android:textSize="17sp"
        android:textStyle="bold" />
</LinearLayout>
`;

const BACKGROUND = `<?xml version="1.0" encoding="utf-8"?>
<shape xmlns:android="http://schemas.android.com/apk/res/android" android:shape="rectangle">
    <solid android:color="#F2B84B" />
    <corners android:radius="24dp" />
</shape>
`;

const INFO = `<?xml version="1.0" encoding="utf-8"?>
<appwidget-provider xmlns:android="http://schemas.android.com/apk/res/android"
    android:initialLayout="@layout/quick_add_widget"
    android:previewLayout="@layout/quick_add_widget"
    android:minWidth="110dp"
    android:minHeight="40dp"
    android:targetCellWidth="2"
    android:targetCellHeight="1"
    android:resizeMode="horizontal|vertical"
    android:updatePeriodMillis="0"
    android:widgetCategory="home_screen" />
`;

function write(file, content) {
  fs.mkdirSync(path.dirname(file), { recursive: true });
  fs.writeFileSync(file, content, 'utf8');
}

module.exports = function withQuickAddWidget(config) {
  config = withAndroidManifest(config, (cfg) => {
    const app = AndroidConfig.Manifest.getMainApplicationOrThrow(cfg.modResults);
    const name = `.${PROVIDER}`;
    app.receiver = (app.receiver || []).filter((r) => r.$['android:name'] !== name);
    app.receiver.push({
      $: { 'android:name': name, 'android:exported': 'false', 'android:label': 'Thêm khoản chi' },
      'intent-filter': [{ action: [{ $: { 'android:name': 'android.appwidget.action.APPWIDGET_UPDATE' } }] }],
      'meta-data': [{ $: { 'android:name': 'android.appwidget.provider', 'android:resource': '@xml/quick_add_widget_info' } }],
    });
    return cfg;
  });

  return withDangerousMod(config, [
    'android',
    async (cfg) => {
      const pkg = cfg.android && cfg.android.package;
      if (!pkg) throw new Error('withQuickAddWidget: thiếu android.package');
      const main = path.join(cfg.modRequest.platformProjectRoot, 'app', 'src', 'main');
      write(path.join(main, 'java', ...pkg.split('.'), `${PROVIDER}.kt`), kotlin(pkg));
      write(path.join(main, 'res', 'layout', 'quick_add_widget.xml'), LAYOUT);
      write(path.join(main, 'res', 'drawable', 'quick_add_widget_bg.xml'), BACKGROUND);
      write(path.join(main, 'res', 'xml', 'quick_add_widget_info.xml'), INFO);
      return cfg;
    },
  ]);
};
