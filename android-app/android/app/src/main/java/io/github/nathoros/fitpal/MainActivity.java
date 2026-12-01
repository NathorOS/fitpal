package io.github.nathoros.fitpal;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        // El puente del widget se registra antes de arrancar la web
        registerPlugin(WidgetPlugin.class);
        super.onCreate(savedInstanceState);
    }
}
