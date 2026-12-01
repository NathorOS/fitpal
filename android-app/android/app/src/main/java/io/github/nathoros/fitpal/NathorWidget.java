package io.github.nathoros.fitpal;

import android.app.PendingIntent;
import android.appwidget.AppWidgetManager;
import android.appwidget.AppWidgetProvider;
import android.content.ComponentName;
import android.content.Context;
import android.content.Intent;
import android.content.SharedPreferences;
import android.widget.RemoteViews;
import java.text.NumberFormat;
import java.text.SimpleDateFormat;
import java.util.Date;
import java.util.Locale;

/** Widget de la pantalla de inicio: calorías que quedan, agua y racha de hoy. */
public class NathorWidget extends AppWidgetProvider {
    static final String PREFS = "nathor_widget";

    @Override
    public void onUpdate(Context ctx, AppWidgetManager mgr, int[] ids) {
        for (int id : ids) mgr.updateAppWidget(id, vista(ctx));
    }

    static void actualizarTodos(Context ctx) {
        AppWidgetManager mgr = AppWidgetManager.getInstance(ctx);
        int[] ids = mgr.getAppWidgetIds(new ComponentName(ctx, NathorWidget.class));
        for (int id : ids) mgr.updateAppWidget(id, vista(ctx));
    }

    private static String num(int n) {
        return NumberFormat.getIntegerInstance(new Locale("es", "AR")).format(n);
    }

    static RemoteViews vista(Context ctx) {
        SharedPreferences p = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE);
        RemoteViews v = new RemoteViews(ctx.getPackageName(), R.layout.widget_nathor);
        String hoy = new SimpleDateFormat("yyyy-MM-dd", Locale.US).format(new Date());
        boolean esHoy = hoy.equals(p.getString("fecha", ""));
        int racha = p.getInt("racha", 0);

        if (!esHoy) {
            // Los datos son de otro día: mejor no mostrar números viejos
            v.setTextViewText(R.id.widget_kcal, "–");
            v.setTextViewText(R.id.widget_kcal_txt, "Abrí la app para arrancar el día");
            v.setTextViewText(R.id.widget_agua, "Agua –");
        } else if (!p.getBoolean("conMeta", false)) {
            v.setTextViewText(R.id.widget_kcal, num(p.getInt("comido", 0)));
            v.setTextViewText(R.id.widget_kcal_txt, "kcal hoy");
            v.setTextViewText(R.id.widget_agua, "Agua " + num(p.getInt("agua", 0)) + " ml");
        } else {
            int quedan = p.getInt("quedan", 0);
            v.setTextViewText(R.id.widget_kcal, num(Math.abs(quedan)));
            v.setTextViewText(R.id.widget_kcal_txt, quedan >= 0 ? "kcal te quedan" : "kcal por encima");
            v.setTextViewText(R.id.widget_agua, "Agua " + num(p.getInt("agua", 0)) + "/" + num(p.getInt("aguaMeta", 0)));
        }
        v.setTextViewText(R.id.widget_racha, "Racha " + racha + (racha == 1 ? " día" : " días"));

        Intent abrir = new Intent(ctx, MainActivity.class);
        abrir.setFlags(Intent.FLAG_ACTIVITY_NEW_TASK | Intent.FLAG_ACTIVITY_SINGLE_TOP);
        PendingIntent pi = PendingIntent.getActivity(ctx, 0, abrir, PendingIntent.FLAG_UPDATE_CURRENT | PendingIntent.FLAG_IMMUTABLE);
        v.setOnClickPendingIntent(R.id.widget_raiz, pi);
        return v;
    }
}
