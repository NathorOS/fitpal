package io.github.nathoros.fitpal;

import android.content.Context;
import android.content.SharedPreferences;
import com.getcapacitor.JSObject;
import com.getcapacitor.Plugin;
import com.getcapacitor.PluginCall;
import com.getcapacitor.PluginMethod;
import com.getcapacitor.annotation.CapacitorPlugin;

/**
 * Puente entre la web y el widget: la web manda los números de hoy (cuando abrís Inicio o anotás algo)
 * y se guardan en el teléfono para que el widget los muestre sin abrir la app.
 */
@CapacitorPlugin(name = "NathorWidget")
public class WidgetPlugin extends Plugin {

    @PluginMethod
    public void actualizar(PluginCall call) {
        Context ctx = getContext();
        SharedPreferences.Editor e = ctx.getSharedPreferences(NathorWidget.PREFS, Context.MODE_PRIVATE).edit();
        e.putString("fecha", call.getString("fecha", ""));
        e.putBoolean("conMeta", Boolean.TRUE.equals(call.getBoolean("conMeta", false)));
        e.putInt("quedan", call.getInt("quedan", 0));
        e.putInt("comido", call.getInt("comido", 0));
        e.putInt("agua", call.getInt("agua", 0));
        e.putInt("aguaMeta", call.getInt("aguaMeta", 0));
        e.putInt("racha", call.getInt("racha", 0));
        e.apply();
        NathorWidget.actualizarTodos(ctx);
        JSObject r = new JSObject();
        r.put("ok", true);
        call.resolve(r);
    }
}
