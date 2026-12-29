import com.android.apksig.ApkSigner;
import com.android.apksig.ApkVerifier;
import java.io.File;
import java.io.FileInputStream;
import java.security.KeyStore;
import java.security.PrivateKey;
import java.security.cert.X509Certificate;
import java.util.Collections;

/** Подпись приложения и её проверка: java -cp apksig.jar Sign.java вход.apk выход.apk ключ.jks псевдоним. Пароль — в переменной PK_PASS.
 * Подпись v2: её понимает Android 7 и новее, а старше игра не поддерживает. */
public class Sign {
    public static void main(String[] a) throws Exception {
        char[] pass = System.getenv("PK_PASS").toCharArray();
        KeyStore k = KeyStore.getInstance("PKCS12");
        try (FileInputStream in = new FileInputStream(a[2])) { k.load(in, pass); }
        ApkSigner.SignerConfig c = new ApkSigner.SignerConfig.Builder("PYATKORO", (PrivateKey) k.getKey(a[3], pass), Collections.singletonList((X509Certificate) k.getCertificate(a[3]))).build();
        new ApkSigner.Builder(Collections.singletonList(c)).setInputApk(new File(a[0])).setOutputApk(new File(a[1])).setMinSdkVersion(24).setV1SigningEnabled(false).setV2SigningEnabled(true).setOtherSignersSignaturesPreserved(false).build().sign();
        ApkVerifier.Result r = new ApkVerifier.Builder(new File(a[1])).setMinCheckedPlatformVersion(24).build().verify();
        System.out.println("подпись: " + (r.isVerified() ? "верна" : "НЕВЕРНА") + ", v1 " + r.isVerifiedUsingV1Scheme() + ", v2 " + r.isVerifiedUsingV2Scheme());
        for (Object e : r.getErrors()) System.out.println("ошибка: " + e);
        for (Object w : r.getWarnings()) System.out.println("замечание: " + w);
        if (!r.isVerified()) System.exit(1);
    }
}
