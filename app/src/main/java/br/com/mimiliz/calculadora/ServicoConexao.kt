package br.com.mimiliz.calculadora

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.Handler
import android.os.IBinder
import android.os.Looper

/**
 * Mantém o app acordado enquanto há uma sala aberta, para a conexão não cair
 * quando o app é minimizado. A notificação é discreta ("Calculadora").
 */
class ServicoConexao : Service() {

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        val nm = getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(CANAL) == null) {
            nm.createNotificationChannel(
                NotificationChannel(CANAL, "Calculadora", NotificationManager.IMPORTANCE_MIN).apply {
                    setShowBadge(false)
                    lockscreenVisibility = Notification.VISIBILITY_SECRET
                }
            )
        }
        val n = Notification.Builder(this, CANAL)
            .setSmallIcon(R.drawable.ic_notificacao)
            .setContentTitle("Calculadora")
            .setOngoing(true)
            .setVisibility(Notification.VISIBILITY_SECRET)
            .build()
        try {
            if (Build.VERSION.SDK_INT >= 29) startForeground(1, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_DATA_SYNC)
            else startForeground(1, n)
        } catch (e: Exception) {
            stopSelf()
        }
        return START_NOT_STICKY
    }

    // App arrastado para fora da lista de recentes: encerra a conversa nos dois lados.
    override fun onTaskRemoved(rootIntent: Intent?) {
        MainActivity.instancia?.encerrar()
        Handler(Looper.getMainLooper()).postDelayed({ stopSelf() }, 800)
    }

    companion object {
        private const val CANAL = "conexao"
        fun iniciar(c: Context) {
            try { c.startForegroundService(Intent(c, ServicoConexao::class.java)) } catch (e: Exception) {}
        }
        fun parar(c: Context) {
            try { c.stopService(Intent(c, ServicoConexao::class.java)) } catch (e: Exception) {}
        }
    }
}
