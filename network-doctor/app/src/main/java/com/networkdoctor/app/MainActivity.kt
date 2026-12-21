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
    private var report by mutableStateOf("اضغط «فحص الشبكة» لقراءة المعلومات المتاحة.")

    private val permissionLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        report = if (granted) diagnose() else "لم تمنح صلاحية قراءة حالة الهاتف. يمكنك فتح إعدادات الشبكة يدوياً."
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(primary = Cyan, background = Navy, surface = Panel)) {
                Screen(
                    report = report,
                    onScan = {
                        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED) {
                            report = diagnose()
                        } else permissionLauncher.launch(Manifest.permission.READ_PHONE_STATE)
                    },
                    onMobile = { openSettings(Settings.ACTION_NETWORK_OPERATOR_SETTINGS) },
                    onApn = { openSettings(Settings.ACTION_APN_SETTINGS) },
                    onWifi = { openSettings(Settings.ACTION_WIFI_SETTINGS) },
                    onInternet = { openInternetPanel() },
                    onShare = { shareReport() }
                )
            }
        }
    }

    override fun onResume() {
        super.onResume()
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED) {
            report = diagnose()
        }
    }

    private fun shareReport() {
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, "تقرير تشخيص شبكة الهاتف - Network Doctor")
            putExtra(Intent.EXTRA_TEXT, report + "\n\nحلّل هذا التقرير وحدد إجراءً مناسباً. لا تنفذ أي تغيير في إعدادات الهاتف دون موافقة المستخدم.")
        }
        startActivity(Intent.createChooser(intent, "مشاركة تقرير التشخيص"))
    }

    private fun openSettings(action: String) {
        try {
            startActivity(Intent(action))
        } catch (_: Exception) {
            startActivity(Intent(Settings.ACTION_SETTINGS))
        }
    }

    private fun openInternetPanel() {
        try {
            startActivity(Intent(Settings.Panel.ACTION_INTERNET_CONNECTIVITY))
        } catch (_: Exception) {
            openSettings(Settings.ACTION_WIRELESS_SETTINGS)
        }
    }

    @Suppress("MissingPermission")
    private fun diagnose(): String {
        val sm = getSystemService(SubscriptionManager::class.java)
        val tm = getSystemService(TelephonyManager::class.java)
        val cm = getSystemService(ConnectivityManager::class.java)
        val out = StringBuilder()
        out.append("نتيجة فحص الجهاز\n")
        out.append("إصدار Android: ").append(android.os.Build.VERSION.RELEASE).append("\n")
        out.append("طراز الجهاز: ").append(android.os.Build.MODEL).append("\n")

        val active = cm.activeNetwork
        val caps = active?.let { cm.getNetworkCapabilities(it) }
        val transport = when {
            caps?.hasTransport(NetworkCapabilities.TRANSPORT_CELLULAR) == true -> "شبكة الهاتف"
            caps?.hasTransport(NetworkCapabilities.TRANSPORT_WIFI) == true -> "Wi-Fi"
            caps?.hasTransport(NetworkCapabilities.TRANSPORT_ETHERNET) == true -> "Ethernet"
            else -> "لا يوجد اتصال معروف"
        }
        out.append("مسار الاتصال الحالي: ").append(transport).append("\n")
        out.append("اتصال إنترنت متاح: ").append(if (caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_INTERNET) == true) "نعم" else "لا").append("\n")
        out.append("اتصال إنترنت متحقق: ").append(if (caps?.hasCapability(NetworkCapabilities.NET_CAPABILITY_VALIDATED) == true) "نعم" else "غير متحقق").append("\n\n")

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
            out.append("تعذر إكمال قراءة الشريحة: ").append(e.javaClass.simpleName).append("\n")
        }
        out.append("حالة IMS/VoLTE: لا يمكن للتطبيقات العادية قراءتها بشكل موثوق على جميع الأجهزة.\n")
        out.append("التحكم: يمكن فتح صفحات إعدادات الهاتف من الأزرار أدناه. تغيير بيانات الهاتف أو وضع الشبكة أو إعدادات IMS مباشرةً محظور على التطبيقات العادية.")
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
private fun Screen(
    report: String,
    onScan: () -> Unit,
    onMobile: () -> Unit,
    onApn: () -> Unit,
    onWifi: () -> Unit,
    onInternet: () -> Unit,
    onShare: () -> Unit
) {
    Column(
        Modifier.fillMaxSize().background(Navy).verticalScroll(rememberScrollState()).padding(20.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Spacer(Modifier.height(22.dp))
        Text("NETWORK DOCTOR AI", color = Cyan, fontSize = 13.sp, letterSpacing = 2.sp)
        Text("طبيب الشبكات", color = Color.White, fontSize = 30.sp)
        Text("مركز فحص وتحكم بإعدادات الاتصال", color = Gold, fontSize = 14.sp)
        Spacer(Modifier.height(22.dp))
        Card(colors = CardDefaults.cardColors(containerColor = Panel), shape = RoundedCornerShape(22.dp)) {
            Column(Modifier.padding(18.dp)) {
                Text("حالة الهاتف والشبكة", color = Cyan, fontSize = 18.sp)
                Spacer(Modifier.height(12.dp))
                Text(report, color = Color(0xFFE4EDF7), fontSize = 14.sp, lineHeight = 23.sp)
            }
        }
        Spacer(Modifier.height(18.dp))
        Button(onClick = onScan, modifier = Modifier.fillMaxWidth().height(54.dp)) { Text("فحص الشبكة الآن") }
        Spacer(Modifier.height(14.dp))
        Text("مركز التحكم", color = Gold, fontSize = 18.sp)
        Text("اختر صفحة الإعدادات، ثم عد إلى التطبيق لإعادة الفحص.", color = Color(0xFF91A7BD), fontSize = 12.sp)
        Spacer(Modifier.height(8.dp))
        OutlinedButton(onClick = onMobile, modifier = Modifier.fillMaxWidth()) { Text("إعدادات شبكة الهاتف وVoLTE") }
        OutlinedButton(onClick = onApn, modifier = Modifier.fillMaxWidth()) { Text("إعدادات نقاط الوصول APN") }
        OutlinedButton(onClick = onWifi, modifier = Modifier.fillMaxWidth()) { Text("إعدادات Wi-Fi") }
        OutlinedButton(onClick = onInternet, modifier = Modifier.fillMaxWidth()) { Text("لوحة الاتصال والإنترنت") }
        Spacer(Modifier.height(14.dp))
        Button(onClick = onShare, modifier = Modifier.fillMaxWidth()) { Text("مشاركة تقرير الفحص مع ChatGPT") }
        Spacer(Modifier.height(16.dp))
        Text("لا يغيّر التطبيق إعدادات المودم أو IMS تلقائياً. كل تعديل يتم من إعدادات Android وباختيارك.", color = Color(0xFF91A7BD), fontSize = 11.sp)
    }
}
