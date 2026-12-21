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
import androidx.compose.animation.core.animateFloatAsState
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.layout.*
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.*
import androidx.compose.runtime.*
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.core.content.ContextCompat

private val Background = Color(0xFF050B16)
private val SurfaceA = Color(0xFF101C30)
private val SurfaceB = Color(0xFF142641)
private val Cyan = Color(0xFF35D8F2)
private val Blue = Color(0xFF4C82FF)
private val Mint = Color(0xFF43E0B2)
private val Amber = Color(0xFFFFC66D)
private val Muted = Color(0xFF91A6C2)

class MainActivity : ComponentActivity() {
    private var report by mutableStateOf("اضغط فحص الشبكة لبدء التحليل.")
    private var scanned by mutableStateOf(false)

    private val permissionLauncher = registerForActivityResult(ActivityResultContracts.RequestPermission()) { granted ->
        if (granted) runScan() else report = "لم تمنح صلاحية قراءة حالة الهاتف. ما زال بإمكانك فتح إعدادات الشبكة يدوياً."
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(primary = Cyan, background = Background, surface = SurfaceA)) {
                DoctorDashboard(
                    report = report,
                    scanned = scanned,
                    onScan = {
                        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED) runScan()
                        else permissionLauncher.launch(Manifest.permission.READ_PHONE_STATE)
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
        if (ContextCompat.checkSelfPermission(this, Manifest.permission.READ_PHONE_STATE) == PackageManager.PERMISSION_GRANTED) runScan()
    }

    private fun runScan() {
        report = diagnose()
        scanned = true
    }

    private fun shareReport() {
        val intent = Intent(Intent.ACTION_SEND).apply {
            type = "text/plain"
            putExtra(Intent.EXTRA_SUBJECT, "تقرير Network Doctor")
            putExtra(Intent.EXTRA_TEXT, report + "\n\nحلّل التقرير واقترح خطوات آمنة. لا تغيّر إعدادات الهاتف دون موافقة المستخدم.")
        }
        startActivity(Intent.createChooser(intent, "مشاركة تقرير التشخيص"))
    }

    private fun openSettings(action: String) {
        try { startActivity(Intent(action)) } catch (_: Exception) { startActivity(Intent(Settings.ACTION_SETTINGS)) }
    }

    private fun openInternetPanel() {
        try { startActivity(Intent(Settings.Panel.ACTION_INTERNET_CONNECTIVITY)) }
        catch (_: Exception) { openSettings(Settings.ACTION_WIRELESS_SETTINGS) }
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
        out.append("حدود التحكم: يمكن فتح صفحات إعدادات الهاتف. تغيير المودم أو IMS مباشرةً محظور على التطبيقات العادية.")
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
private fun DoctorDashboard(
    report: String,
    scanned: Boolean,
    onScan: () -> Unit,
    onMobile: () -> Unit,
    onApn: () -> Unit,
    onWifi: () -> Unit,
    onInternet: () -> Unit,
    onShare: () -> Unit
) {
    val connected = report.contains("اتصال إنترنت متحقق: نعم")
    val simReady = report.contains("حالة SIM: جاهزة")
    val cellular = report.contains("شبكة الهاتف") || report.contains("4G LTE")
    val score = if (connected) 92f else if (scanned && simReady) 58f else 24f
    val animatedScore by animateFloatAsState(targetValue = score, label = "network-score")
    val status = if (connected) "الاتصال مستقر" else if (scanned) "تحتاج الشبكة إلى فحص" else "بانتظار الفحص"
    val statusColor = if (connected) Mint else Amber

    Column(
        Modifier.fillMaxSize().background(Brush.verticalGradient(listOf(Color(0xFF0D1B32), Background, Color(0xFF07111F))))
            .verticalScroll(rememberScrollState()).padding(horizontal = 18.dp, vertical = 16.dp),
        horizontalAlignment = Alignment.CenterHorizontally
    ) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            Column {
                Text("NETWORK DOCTOR", color = Cyan, fontSize = 12.sp, fontWeight = FontWeight.Bold, letterSpacing = 2.sp)
                Text("مركز ذكاء الشبكات", color = Color.White, fontSize = 25.sp, fontWeight = FontWeight.ExtraBold)
            }
            Box(Modifier.size(48.dp).clip(CircleShape).background(Color(0xFF143653)), contentAlignment = Alignment.Center) {
                Text("ND", color = Cyan, fontSize = 18.sp, fontWeight = FontWeight.Black)
            }
        }
        Spacer(Modifier.height(18.dp))
        Card(
            modifier = Modifier.fillMaxWidth(),
            shape = RoundedCornerShape(28.dp),
            colors = CardDefaults.cardColors(containerColor = Color.Transparent)
        ) {
            Box(Modifier.background(Brush.linearGradient(listOf(Color(0xFF163A5B), Color(0xFF101C32), Color(0xFF182A48)))).padding(18.dp)) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.fillMaxWidth()) {
                    Text("مؤشر صحة الاتصال", color = Color(0xFFB8D6EA), fontSize = 14.sp)
                    Spacer(Modifier.height(12.dp))
                    Box(contentAlignment = Alignment.Center, modifier = Modifier.size(174.dp)) {
                        Canvas(Modifier.fillMaxSize()) {
                            val stroke = 13.dp.toPx()
                            drawArc(Color(0xFF29425F), -210f, 240f, false, style = androidx.compose.ui.graphics.drawscope.Stroke(stroke, cap = StrokeCap.Round))
                            drawArc(Brush.sweepGradient(listOf(Cyan, Blue, Mint)), -210f, 240f * (animatedScore / 100f), false, style = androidx.compose.ui.graphics.drawscope.Stroke(stroke, cap = StrokeCap.Round))
                        }
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text(animatedScore.toInt().toString(), color = Color.White, fontSize = 42.sp, fontWeight = FontWeight.Black)
                            Text("من 100", color = Muted, fontSize = 12.sp)
                        }
                    }
                    Spacer(Modifier.height(8.dp))
                    Text(status, color = statusColor, fontSize = 17.sp, fontWeight = FontWeight.Bold)
                    Text("النتيجة تقديرية لحالة الاتصال وليست قياساً لجودة VoLTE", color = Muted, fontSize = 10.sp, textAlign = TextAlign.Center)
                }
            }
        }
        Spacer(Modifier.height(14.dp))
        Row(Modifier.fillMaxWidth(), horizontalArrangement = Arrangement.spacedBy(10.dp)) {
            MetricCard("الإنترنت", if (connected) "متصل" else "غير مؤكد", if (connected) Mint else Amber, Modifier.weight(1f))
            MetricCard("الشريحة", if (simReady) "جاهزة" else "غير مؤكدة", if (simReady) Mint else Amber, Modifier.weight(1f))
            MetricCard("الاتصال", if (cellular) "خلوي" else "متنوع", Cyan, Modifier.weight(1f))
        }
        Spacer(Modifier.height(18.dp))
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically) {
            Text("مركز العمليات", color = Color.White, fontSize = 19.sp, fontWeight = FontWeight.Bold)
            Spacer(Modifier.weight(1f))
            Text("TOOLS / 04", color = Muted, fontSize = 10.sp, letterSpacing = 1.sp)
        }
        Spacer(Modifier.height(10.dp))
        ActionTile("شبكة الهاتف وVoLTE", "إدارة الشبكة الخلوية", "01", onMobile)
        ActionTile("نقاط الوصول APN", "مراجعة إعدادات اتصال البيانات", "02", onApn)
        ActionTile("اتصال Wi-Fi", "إعداد الشبكات اللاسلكية", "03", onWifi)
        ActionTile("لوحة الإنترنت", "عرض مفاتيح الاتصال السريعة", "04", onInternet)
        Spacer(Modifier.height(16.dp))
        Button(
            onClick = onScan,
            modifier = Modifier.fillMaxWidth().height(58.dp),
            shape = RoundedCornerShape(18.dp),
            colors = ButtonDefaults.buttonColors(containerColor = Cyan, contentColor = Color(0xFF04111D))
        ) {
            Text("⟳   ابدأ الفحص الذكي", fontSize = 17.sp, fontWeight = FontWeight.ExtraBold)
        }
        Spacer(Modifier.height(9.dp))
        OutlinedButton(onClick = onShare, modifier = Modifier.fillMaxWidth().height(50.dp), shape = RoundedCornerShape(16.dp)) {
            Text("مشاركة تقرير التشخيص", color = Color.White, fontWeight = FontWeight.SemiBold)
        }
        Spacer(Modifier.height(16.dp))
        Card(Modifier.fillMaxWidth(), colors = CardDefaults.cardColors(containerColor = SurfaceA), shape = RoundedCornerShape(20.dp)) {
            Column(Modifier.padding(15.dp)) {
                Text("سجل التحليل", color = Cyan, fontWeight = FontWeight.Bold)
                Spacer(Modifier.height(8.dp))
                Text(report, color = Color(0xFFD3E0EF), fontSize = 12.sp, lineHeight = 20.sp)
            }
        }
        Spacer(Modifier.height(14.dp))
        Text("OFFLINE DIAGNOSTICS  •  ANDROID NETWORK TOOLS", color = Color(0xFF536B88), fontSize = 9.sp, letterSpacing = 1.sp)
        Text("لا يغيّر التطبيق إعدادات المودم أو IMS تلقائياً. التغييرات الحساسة تتم من إعدادات Android وباختيارك.", color = Muted, fontSize = 10.sp, textAlign = TextAlign.Center, lineHeight = 16.sp)
        Spacer(Modifier.height(18.dp))
    }
}

@Composable
private fun MetricCard(title: String, value: String, accent: Color, modifier: Modifier = Modifier) {
    Card(modifier, shape = RoundedCornerShape(18.dp), colors = CardDefaults.cardColors(containerColor = SurfaceA)) {
        Column(Modifier.padding(vertical = 14.dp, horizontal = 8.dp).fillMaxWidth(), horizontalAlignment = Alignment.CenterHorizontally) {
            Box(Modifier.size(7.dp).clip(CircleShape).background(accent))
            Spacer(Modifier.height(8.dp))
            Text(value, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold)
            Text(title, color = Muted, fontSize = 10.sp)
        }
    }
}

@Composable
private fun ActionTile(title: String, subtitle: String, number: String, onClick: () -> Unit) {
    Card(
        onClick = onClick,
        modifier = Modifier.fillMaxWidth().padding(vertical = 4.dp),
        shape = RoundedCornerShape(17.dp),
        colors = CardDefaults.cardColors(containerColor = SurfaceA)
    ) {
        Row(Modifier.fillMaxWidth().padding(horizontal = 15.dp, vertical = 14.dp), verticalAlignment = Alignment.CenterVertically) {
            Box(Modifier.size(38.dp).clip(RoundedCornerShape(12.dp)).background(SurfaceB), contentAlignment = Alignment.Center) {
                Text(number, color = Cyan, fontSize = 13.sp, fontWeight = FontWeight.Bold)
            }
            Spacer(Modifier.width(12.dp))
            Column(Modifier.weight(1f)) {
                Text(title, color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                Text(subtitle, color = Muted, fontSize = 10.sp)
            }
            Text("‹", color = Cyan, fontSize = 25.sp)
        }
    }
}
