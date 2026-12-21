package com.networkdoctor.app

import android.Manifest
import android.content.Intent
import android.content.pm.PackageManager
import android.net.ConnectivityManager
import android.net.NetworkCapabilities
import android.os.Bundle
import android.provider.Settings
import android.telephony.SubscriptionManager
import android.telephony.TelephonyManager
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat

private val Navy = Color(0xFF071426)
private val Panel = Color(0xFF10243D)
private val Cyan = Color(0xFF29C5F6)
private val Gold = Color(0xFFFFC857)

class MainActivity : ComponentActivity() {
    private var permissionGranted by mutableStateOf(false)
    private var report by mutableStateOf("اضغط «فحص الشبكة» لقراءة المعلومات المتاحة.")
    private val permissionLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        permissionGranted = granted
        if (granted) report = diagnose()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        permissionGranted = ContextCompat.checkSelfPermission(this, Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(primary = Cyan, background = Navy, surface = Panel)) {
                Screen(
                    report = report,
                    onScan = {
                        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED) {
                            report = diagnose()
                        } else permissionLauncher.launch(Manifest.permission.READ_PHONE_STATE)
                    },
                    onNetwork = { openSettings(Settings.ACTION_NETWORK_OPERATOR_SETTINGS) },
                    onApn = { openSettings(Settings.ACTION_APN_SETTINGS) },
                    onWireless = { openSettings(Settings.ACTION_WIRELESS_SETTINGS) },
                    onShare = { shareReport() }
                )
            }
        }
    }

    private fun shareReport() {
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, "تقرير تشخيص شبكة الهاتف - Network Doctor")
            putExtra(Intent.EXTRA_TEXT, report + "\n\nحلّل هذا التقرير وحدد خطوات إصلاح آمنة ومناسبة للهاتف.")
        }
        startActivity(Intent.createChooser(intent, "إرسال تقرير التشخيص"))
    }

    private fun openSettings(action: String) {
        try { startActivity(Intent(action)) }
        catch (_: Exception) { startActivity(Intent(Settings.ACTION_SETTINGS)) }
    }

    @Suppress("MissingPermission")
    private fun diagnose(): String {
        val sm = getSystemService(SubscriptionManager::class.java)
        val tm = getSystemService(TelephonyManager::class.java)
        val out = StringBuilder()
        out.append("نتيجة فحص الجهاز\n")
        out.append("إصدار Android: ").append(android.os.Build.VERSION.RELEASE).append("\n")
        out.append("طراز الجهاز: ").append(android.os.Build.MODEL).append("\n\n")
        try {
            val subs = sm.activeSubscriptionInfoList.orEmpty()
            if (subs.isEmpty()) out.append("الشريحة: لم يتمكن النظام من عرض شريحة نشطة.\n")
            subs.forEachIndexed { index, sub ->
                val scoped = tm.createForSubscriptionId(sub.subscriptionId)
                out.append("الشريحة ").append(index + 1).append(": ").append(sub.carrierName).append("\n")
                out.append("حالة SIM: ").append(if (scoped.simState == TelephonyManager.SIM_STATE_READY) "جاهزة" else "غير جاهزة أو غير معروفة").append("\n")
                out.append("شبكة البيانات: ").append(networkName(scoped.dataNetworkType)).append("\n")
                out.append("شبكة الصوت: ").append(networkName(scoped.voiceNetworkType)).append("\n")
                out.append("تجوال: ").append(if (scoped.isNetworkRoaming) "نعم" else "لا").append("\n\n")
            }
        } catch (e: SecurityException) {
            out.append("منع النظام قراءة بعض معلومات الشريحة: ").append(e.message ?: "صلاحية غير متاحة").append("\n")
        } catch (e: Exception) {
            out.append("تعذر إكمال القراءة: ").append(e.javaClass.simpleName).append("\n")
        }
        out.append("حالة IMS/VoLTE: لا تسمح صلاحيات التطبيقات العادية بقراءة حالة تسجيل IMS بشكل موثوق على جميع الأجهزة.\n")
        out.append("الإجراء التالي: افتح إعدادات الشبكة وافحص نوع الشبكة وخيارات المكالمات عبر 4G مع شركة الاتصالات.")
        return out.toString()
    }

    private fun networkName(type: Int): String = when (type) {
        TelephonyManager.NETWORK_TYPE_UNKNOWN -> "غير معروف"
        TelephonyManager.NETWORK_TYPE_GPRS, TelephonyManager.NETWORK_TYPE_EDGE, TelephonyManager.NETWORK_TYPE_CDMA,
        TelephonyManager.NETWORK_TYPE_1xRTT, TelephonyManager.NETWORK_TYPE_IDEN, TelephonyManager.NETWORK_TYPE_GSM -> "2G"
        TelephonyManager.NETWORK_TYPE_UMTS, TelephonyManager.NETWORK_TYPE_EVDO_0, TelephonyManager.NETWORK_TYPE_EVDO_A,
        TelephonyManager.NETWORK_TYPE_HSDPA, TelephonyManager.NETWORK_TYPE_HSUPA, TelephonyManager.NETWORK_TYPE_HSPA,
        TelephonyManager.NETWORK_TYPE_EVDO_B, TelephonyManager.NETWORK_TYPE_EHRPD, TelephonyManager.NETWORK_TYPE_HSPAP,
        TelephonyManager.NETWORK_TYPE_TD_SCDMA -> "3G"
        TelephonyManager.NETWORK_TYPE_LTE -> "4G LTE"
        TelephonyManager.NETWORK_TYPE_NR -> "5G"
        else -> "نوع شبكة آخر ($type)"
    }
}

@Composable
private fun Screen(report: String, onScan: () -> Unit, onNetwork: () -> Unit, onApn: () -> Unit, onWireless: () -> Unit, onShare: () -> Unit) {
    Column(
        Modifier.fillMaxSize().background(Navy).verticalScroll(rememberScrollState()).padding(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(Modifier.height(22.dp))
        Text("NETWORK DOCTOR", color = Cyan, fontSize = 13.sp, letterSpacing = 3.sp)
        Text("طبيب الشبكات", color = Color.White, fontSize = 30.sp)
        Text("تشخيص اتصال الهاتف وVoLTE", color = Gold, fontSize = 14.sp)
        Spacer(Modifier.height(22.dp))
        Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(22.dp)) {
            Column(Modifier.padding(18.dp)) {
                Text("مركز التشخيص", color = Cyan, fontSize = 18.sp)
                Spacer(Modifier.height(12.dp))
                Text(report, color = Color(0xFFE4EDF7), fontSize = 14.sp, lineHeight = 23.sp)
            }
        }
        Spacer(Modifier.height(18.dp))
        Button(onClick = onScan, modifier = Modifier.fillMaxWidth().height(54.dp)) { Text("فحص الشبكة الآن") }
        Spacer(Modifier.height(10.dp))
        OutlinedButton(onClick = onNetwork, modifier = Modifier.fillMaxWidth()) { Text("إعدادات شبكة الهاتف") }
        OutlinedButton(onClick = onApn, modifier = Modifier.fillMaxWidth()) { Text("إعدادات نقاط الوصول APN") }
        OutlinedButton(onClick = onWireless, modifier = Modifier.fillMaxWidth()) { Text("إعدادات الاتصال") }\n        OutlinedButton(onClick = onShare, modifier = Modifier.fillMaxWidth()) { Text("مشاركة تقرير التشخيص مع ChatGPT") }
        Spacer(Modifier.height(16.dp))
        Text("يعمل محلياً • لا يرسل بياناتك إلى الإنترنت", color = Color(0xFF91A7BD), fontSize = 12.sp)
        Text("لا يغيّر إعدادات المودم أو IMS دون صلاحيات الشركة المصنّعة.", color = Color(0xFF91A7BD), fontSize = 11.sp)
    }
}
