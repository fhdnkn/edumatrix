import React from 'react';
import { View, Text, StyleSheet, ScrollView, TouchableOpacity } from 'react-native';
import { Ionicons } from '@expo/vector-icons';

export default function PrivacyPolicyScreen({ navigation }) {
    return (
        <View style={styles.container}>
            {/* Header */}
            <View style={styles.header}>
                <TouchableOpacity onPress={() => navigation.goBack()} style={styles.backButton}>
                    <Ionicons name="arrow-forward" size={24} color="#1e293b" />
                </TouchableOpacity>
                <Text style={styles.headerTitle}>سياسة الخصوصية</Text>
            </View>

            <ScrollView style={styles.content} contentContainerStyle={{ paddingBottom: 40 }}>
                {/* Last Updated */}
                <Text style={styles.lastUpdated}>آخر تحديث: ديسمبر 2024</Text>

                {/* Introduction */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>مقدمة</Text>
                    <Text style={styles.paragraph}>
                        مرحباً بك في تطبيق EduMatrix. نحن نقدر ثقتك بنا ونلتزم بحماية خصوصيتك.
                        توضح سياسة الخصوصية هذه كيفية جمع معلوماتك الشخصية واستخدامها وحمايتها عند استخدام تطبيقنا.
                    </Text>
                </View>

                {/* Data Collection */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>البيانات التي نجمعها</Text>
                    <Text style={styles.paragraph}>نقوم بجمع الأنواع التالية من البيانات:</Text>
                    <View style={styles.bulletList}>
                        <Text style={styles.bulletItem}>• <Text style={styles.bold}>معلومات الحساب:</Text> الاسم، البريد الإلكتروني، الرقم الجامعي</Text>
                        <Text style={styles.bulletItem}>• <Text style={styles.bold}>بيانات الحضور:</Text> سجلات الحضور والغياب المرتبطة بالمقررات</Text>
                        <Text style={styles.bulletItem}>• <Text style={styles.bold}>بيانات الجهاز:</Text> معرف الجهاز لغرض التحقق من الهوية</Text>
                        <Text style={styles.bulletItem}>• <Text style={styles.bold}>بيانات الموقع:</Text> الموقع الجغرافي (فقط عند تسجيل الحضور وبإذن منك)</Text>
                        <Text style={styles.bulletItem}>• <Text style={styles.bold}>الدرجات:</Text> درجات الطلاب في المقررات المختلفة</Text>
                    </View>
                </View>

                {/* How We Use Data */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>كيف نستخدم بياناتك</Text>
                    <Text style={styles.paragraph}>نستخدم البيانات المجمعة للأغراض التالية:</Text>
                    <View style={styles.bulletList}>
                        <Text style={styles.bulletItem}>• تقديم خدمات تسجيل الحضور والغياب</Text>
                        <Text style={styles.bulletItem}>• إدارة المقررات والطلاب</Text>
                        <Text style={styles.bulletItem}>• إنشاء التقارير الأكاديمية</Text>
                        <Text style={styles.bulletItem}>• تحسين تجربة المستخدم</Text>
                        <Text style={styles.bulletItem}>• منع الغش في تسجيل الحضور</Text>
                        <Text style={styles.bulletItem}>• التواصل معك بشأن حسابك</Text>
                    </View>
                </View>

                {/* Data Protection */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>حماية البيانات</Text>
                    <Text style={styles.paragraph}>
                        نحن نستخدم إجراءات أمنية متقدمة لحماية بياناتك، بما في ذلك:
                    </Text>
                    <View style={styles.bulletList}>
                        <Text style={styles.bulletItem}>• تشفير البيانات أثناء النقل والتخزين</Text>
                        <Text style={styles.bulletItem}>• المصادقة الآمنة للمستخدمين</Text>
                        <Text style={styles.bulletItem}>• التخزين الآمن على خوادم Supabase</Text>
                        <Text style={styles.bulletItem}>• عدم مشاركة البيانات مع أطراف ثالثة</Text>
                    </View>
                </View>

                {/* Data Sharing */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>مشاركة البيانات</Text>
                    <Text style={styles.paragraph}>
                        نحن لا نبيع أو نؤجر بياناتك الشخصية لأي طرف ثالث. قد نشارك البيانات فقط مع:
                    </Text>
                    <View style={styles.bulletList}>
                        <Text style={styles.bulletItem}>• إدارة الجامعة أو المؤسسة التعليمية (حسب الحاجة)</Text>
                        <Text style={styles.bulletItem}>• الأساتذة المسؤولون عن المقررات التي تسجل فيها</Text>
                        <Text style={styles.bulletItem}>• السلطات القانونية (عند الطلب القانوني فقط)</Text>
                    </View>
                </View>

                {/* User Rights */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>حقوقك</Text>
                    <Text style={styles.paragraph}>لديك الحق في:</Text>
                    <View style={styles.bulletList}>
                        <Text style={styles.bulletItem}>• الوصول إلى بياناتك الشخصية</Text>
                        <Text style={styles.bulletItem}>• تصحيح أي معلومات غير دقيقة</Text>
                        <Text style={styles.bulletItem}>• طلب حذف حسابك وبياناتك</Text>
                        <Text style={styles.bulletItem}>• الانسحاب من استخدام التطبيق في أي وقت</Text>
                    </View>
                </View>

                {/* Children's Privacy */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>خصوصية الأطفال</Text>
                    <Text style={styles.paragraph}>
                        هذا التطبيق مخصص للاستخدام في البيئة الجامعية والتعليمية. لا نجمع عمداً
                        معلومات من الأطفال دون سن 13 عاماً.
                    </Text>
                </View>

                {/* Changes to Policy */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>التغييرات على هذه السياسة</Text>
                    <Text style={styles.paragraph}>
                        قد نقوم بتحديث سياسة الخصوصية هذه من وقت لآخر. سنقوم بإعلامك بأي
                        تغييرات جوهرية عن طريق نشر السياسة الجديدة على هذه الصفحة وتحديث تاريخ "آخر تحديث".
                    </Text>
                </View>

                {/* Contact */}
                <View style={styles.section}>
                    <Text style={styles.sectionTitle}>اتصل بنا</Text>
                    <Text style={styles.paragraph}>
                        إذا كان لديك أي أسئلة حول سياسة الخصوصية هذه، يرجى التواصل معنا عبر:
                    </Text>
                    <View style={styles.contactInfo}>
                        <View style={styles.contactRow}>
                            <Ionicons name="mail-outline" size={20} color="#4f46e5" />
                            <Text style={styles.contactText}>info@edumatrix.org</Text>
                        </View>
                        <View style={[styles.contactRow, { marginTop: 8 }]}>
                            <Ionicons name="person-outline" size={20} color="#4f46e5" />
                            <Text style={styles.contactText}>Ahmed Ibrahim Abdelfattah</Text>
                        </View>
                        <View style={[styles.contactRow, { marginTop: 8 }]}>
                            <Ionicons name="call-outline" size={20} color="#4f46e5" />
                            <Text style={styles.contactText}>+201000566931</Text>
                        </View>
                    </View>
                </View>

                {/* Footer */}
                <Text style={styles.footer}>
                    باستخدام تطبيق EduMatrix، فإنك توافق على سياسة الخصوصية هذه.
                </Text>
            </ScrollView>
        </View>
    );
}

const styles = StyleSheet.create({
    container: { flex: 1, backgroundColor: '#f8fafc' },
    header: {
        flexDirection: 'row-reverse',
        alignItems: 'center',
        paddingHorizontal: 20,
        paddingTop: 60,
        paddingBottom: 20,
        backgroundColor: '#fff',
        borderBottomWidth: 1,
        borderBottomColor: '#e2e8f0'
    },
    backButton: {
        width: 40,
        height: 40,
        borderRadius: 12,
        backgroundColor: '#f1f5f9',
        justifyContent: 'center',
        alignItems: 'center',
        marginLeft: 12
    },
    headerTitle: {
        fontSize: 20,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b',
        flex: 1,
        textAlign: 'right'
    },
    content: { flex: 1, padding: 20 },
    lastUpdated: {
        fontSize: 12,
        fontFamily: 'Tajawal_500Medium',
        color: '#64748b',
        textAlign: 'right',
        marginBottom: 20
    },
    section: {
        backgroundColor: '#fff',
        borderRadius: 16,
        padding: 20,
        marginBottom: 16,
        shadowColor: '#000',
        shadowOpacity: 0.04,
        shadowRadius: 8,
        elevation: 2
    },
    sectionTitle: {
        fontSize: 18,
        fontFamily: 'Tajawal_700Bold',
        color: '#1e293b',
        textAlign: 'right',
        marginBottom: 12,
        borderBottomWidth: 2,
        borderBottomColor: '#4f46e5',
        paddingBottom: 8
    },
    paragraph: {
        fontSize: 14,
        fontFamily: 'Tajawal_400Regular',
        color: '#475569',
        textAlign: 'right',
        lineHeight: 24
    },
    bulletList: { marginTop: 12 },
    bulletItem: {
        fontSize: 14,
        fontFamily: 'Tajawal_400Regular',
        color: '#475569',
        textAlign: 'right',
        lineHeight: 26,
        marginBottom: 4
    },
    bold: { fontFamily: 'Tajawal_700Bold', color: '#1e293b' },
    contactInfo: { marginTop: 16 },
    contactRow: {
        flexDirection: 'row-reverse',
        alignItems: 'center',
        gap: 12,
        backgroundColor: '#f8fafc',
        padding: 12,
        borderRadius: 10
    },
    contactText: {
        fontSize: 14,
        fontFamily: 'Tajawal_500Medium',
        color: '#4f46e5'
    },
    footer: {
        fontSize: 13,
        fontFamily: 'Tajawal_500Medium',
        color: '#64748b',
        textAlign: 'center',
        marginTop: 20,
        paddingHorizontal: 20
    }
});
