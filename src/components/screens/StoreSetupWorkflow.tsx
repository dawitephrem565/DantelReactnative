import { Shapes } from '@/constants/theme';
import { supabase } from '@/lib/supabaseClient';
import { Feather, MaterialIcons } from '@expo/vector-icons';
import { useState } from 'react';
import {
    ActivityIndicator,
    KeyboardAvoidingView,
    Modal,
    Platform,
    ScrollView,
    StyleSheet,
    Text,
    TextInput,
    TouchableOpacity,
    View
} from 'react-native';

const ETHIOPIAN_LOCATIONS: Record<string, string[]> = {
    'Addis Ababa': ['Bole', 'Kirkos', 'Yeka', 'Arada', 'Lideta', 'Nifas Silk-Lafto', 'Kolfe Keranio', 'Gullele', 'Akaki Kality', 'Addis Ketema', 'Lemi Kura'],
    'Hawassa': ['Chefe', 'Misrak', 'Tababor', 'Haik Dar', 'Bahil Adar'],
    'Adama': ['Bole', 'Lugo', 'Melka Adama', 'Dembela'],
    'Bahir Dar': ['Fasilo', 'Shum Abo', 'Sefene Selam', 'Tana'],
    'Dire Dawa': ['Dil-Chora', 'Magala', 'Kebele 02', 'Kebele 07']
};
interface StoreSetupProps {
    visible: boolean;
    onClose: () => void;
    onSetupComplete: (data: { storeId: string }) => void;
}

export default function StoreSetupWorkflow({ visible, onClose, onSetupComplete }: StoreSetupProps) {
    const [step, setStep] = useState(1);
    const [storeName, setStoreName] = useState('');
    const [storeDescr, setStoreDescr] = useState('');
    const [city, setCity] = useState('');
    const [subCity, setSubCity] = useState('');

    const [isCityPickerVisible, setIsCityPickerVisible] = useState(false);
    const [isSubCityPickerVisible, setIsSubCityPickerVisible] = useState(false);
    const [submitting, setSubmitting] = useState(false);

    const handleNextStep = () => {
        if (step === 1 && !storeName.trim()) {
            alert('Please specify a valid name for your business storefront.');
            return;
        }
        setStep(2);
    };

    const handleFinishSetup = async () => {
        if (!city || !subCity) {
            alert('Please populate your location metrics parameters before submission.');
            return;
        }

        try {
            setSubmitting(true);
            const userObj = (await supabase.auth.getUser()).data.user;
            if (!userObj) throw new Error('Unassigned identity authentication context.');

            const storePayload = {
                owner_id: userObj.id,
                store_name: storeName.trim(),
                store_description: storeDescr.trim(),
                city: city,
                sub_city: subCity,
                created_at: new Date().toISOString()
            };

            const { data, error } = await supabase
                .from('stores')
                .insert([storePayload])
                .select('id')
                .single();

            if (error) throw error;

            alert('Business setup operations committed successfully.');
            onSetupComplete({ storeId: data.id });
            resetWorkflowState();
        } catch (err: any) {
            console.error(err);
            alert(err.message || 'Data mutations processing error occurs on server integration nodes.');
        } finally {
            setSubmitting(false);
        }
    };

    const resetWorkflowState = () => {
        setStep(1);
        setStoreName('');
        setStoreDescr('');
        setCity('');
        setSubCity('');
    };

    return (
        <Modal visible={visible} animationType="slide" presentationStyle="pageSheet" onRequestClose={onClose}>
            <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : 'height'} style={styles.modalCanvasContainer}>
                <View style={styles.workflowHeaderStrip}>
                    <TouchableOpacity onPress={onClose} disabled={submitting}>
                        <MaterialIcons name="close" size={24} color="#1A202C" />
                    </TouchableOpacity>
                    <Text style={styles.workflowHeaderTitleLabel}>Store Configuration Setup</Text>
                    <View style={{ width: 24 }} />
                </View>

                <ScrollView style={{ flex: 1 }} contentContainerStyle={{ padding: 24 }} keyboardShouldPersistTaps="handled">
                    {/* Progress Indicator Dots */}
                    <View style={styles.stepIndicatorTrackerRow}>
                        <View style={[styles.stepIndicatorBarItem, { backgroundColor: '#005C8A' }]} />
                        <View style={[styles.stepIndicatorBarItem, { backgroundColor: step === 2 ? '#005C8A' : '#E2E8F0' }]} />
                    </View>

                    {step === 1 ? (
                        <View>
                            <Text style={styles.stepTitleLabelString}>Tell us about your store</Text>
                            <Text style={styles.stepSubtitleLabelString}>Choose a distinctive title identity and summary index tags for your display window platform layers.</Text>

                            <Text style={styles.formInputFieldLabelHeader}>Store Name *</Text>
                            <TextInput
                                style={styles.formTextInputFieldBoxWrapper}
                                placeholder="e.g., Dave's Premium Tech Shop"
                                value={storeName}
                                onChangeText={setStoreName}
                                maxLength={40}
                                {...Platform.select({ web: { outlineStyle: 'none' } as any })}
                            />

                            <Text style={styles.formInputFieldLabelHeader}>Description / Motto</Text>
                            <TextInput
                                style={[styles.formTextInputFieldBoxWrapper, { height: 90, textAlignVertical: 'top', paddingTop: 12 }]}
                                placeholder="e.g., Authentic high-performance electronic appliances imports."
                                value={storeDescr}
                                onChangeText={setStoreDescr}
                                multiline
                                maxLength={200}
                                {...Platform.select({ web: { outlineStyle: 'none' } as any })}
                            />

                            <TouchableOpacity style={styles.workflowExecutionActionTriggerButton} onPress={handleNextStep}>
                                <Text style={styles.actionTriggerLabelString}>Continue Workflow</Text>
                            </TouchableOpacity>
                        </View>
                    ) : (
                        <View>
                            <Text style={styles.stepTitleLabelString}>Where is your business located?</Text>
                            <Text style={styles.stepSubtitleLabelString}>Specify geographic operating vectors to route logistics workflows correctly.</Text>

                            <Text style={styles.formInputFieldLabelHeader}>City Hub Region *</Text>
                            <TouchableOpacity style={styles.formTextInputFieldBoxWrapper} onPress={() => setIsCityPickerVisible(true)}>
                                <View style={styles.dropdownSelectTouchable}>
                                    <Text style={{ color: city ? '#1A202C' : '#A0AEC0' }}>{city || 'Select operational city registry'}</Text>
                                    <Feather name="chevron-down" size={18} color="#718096" />
                                </View>
                            </TouchableOpacity>

                            <Text style={styles.formInputFieldLabelHeader}>Sub-City / Zone *</Text>
                            <TouchableOpacity
                                style={[styles.formTextInputFieldBoxWrapper, !city && { backgroundColor: '#F7FAFC', opacity: 0.6 }]}
                                onPress={() => city && setIsSubCityPickerVisible(true)}
                                disabled={!city}
                            >
                                <View style={styles.dropdownSelectTouchable}>
                                    <Text style={{ color: subCity ? '#1A202C' : '#A0AEC0' }}>{subCity || 'Select regional zone vector mapping'}</Text>
                                    <Feather name="chevron-down" size={18} color="#718096" />
                                </View>
                            </TouchableOpacity>

                            <View style={{ flexDirection: 'row', gap: 12, marginTop: 24 }}>
                                <TouchableOpacity style={[styles.workflowExecutionActionTriggerButton, { flex: 1, backgroundColor: '#EDF2F7' }]} onPress={() => setStep(1)} disabled={submitting}>
                                    <Text style={[styles.actionTriggerLabelString, { color: '#4A5568' }]}>Back</Text>
                                </TouchableOpacity>
                                <TouchableOpacity style={[styles.workflowExecutionActionTriggerButton, { flex: 2 }]} onPress={handleFinishSetup} disabled={submitting}>
                                    {submitting ? <ActivityIndicator size="small" color="#FFFFFF" /> : <Text style={styles.actionTriggerLabelString}>Finish Setup</Text>}
                                </TouchableOpacity>
                            </View>
                        </View>
                    )}
                </ScrollView>

                {/* City Picker Modal */}
                <Modal visible={isCityPickerVisible} transparent animationType="fade">
                    <TouchableOpacity style={styles.pickerBackdropDimBlurBackground} activeOpacity={1} onPress={() => setIsCityPickerVisible(false)}>
                        <View style={styles.pickerContainerCardElement}>
                            <Text style={styles.pickerTitleLabelHeader}>Select City</Text>
                            {Object.keys(ETHIOPIAN_LOCATIONS).map((cityName) => (
                                <TouchableOpacity
                                    key={cityName}
                                    style={styles.categoryItemRowSelectionLine}
                                    onPress={() => { setCity(cityName); setSubCity(''); setIsCityPickerVisible(false); }}
                                >
                                    <Text style={styles.categoryItemLabelRowText}>{cityName}</Text>
                                </TouchableOpacity>
                            ))}
                        </View>
                    </TouchableOpacity>
                </Modal>

                {/* Sub-City Picker Modal */}
                <Modal visible={isSubCityPickerVisible} transparent animationType="fade">
                    <TouchableOpacity style={styles.pickerBackdropDimBlurBackground} activeOpacity={1} onPress={() => setIsSubCityPickerVisible(false)}>
                        <View style={styles.pickerContainerCardElement}>
                            <Text style={styles.pickerTitleLabelHeader}>Select Sub-City / Zone</Text>
                            <ScrollView style={{ maxHeight: 300 }}>
                                {city && ETHIOPIAN_LOCATIONS[city]?.map((subName) => (
                                    <TouchableOpacity
                                        key={subName}
                                        style={styles.categoryItemRowSelectionLine}
                                        onPress={() => { setSubCity(subName); setIsSubCityPickerVisible(false); }}
                                    >
                                        <Text style={styles.categoryItemLabelRowText}>{subName}</Text>
                                    </TouchableOpacity>
                                ))}
                            </ScrollView>
                        </View>
                    </TouchableOpacity>
                </Modal>
            </KeyboardAvoidingView>
        </Modal>
    );
}

const styles = StyleSheet.create({
    modalCanvasContainer: { flex: 1, backgroundColor: '#FFFFFF' },
    workflowHeaderStrip: { height: 56, borderBottomWidth: 1, borderBottomColor: '#E2E8F0', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 16 },
    workflowHeaderTitleLabel: { fontSize: 16, fontWeight: '700', color: '#1A202C' },
    stepIndicatorTrackerRow: { flexDirection: 'row', gap: 6, marginBottom: 24, marginTop: 10 },
    stepIndicatorBarItem: { flex: 1, height: 4, borderRadius: 2 },
    stepTitleLabelString: { fontSize: 22, fontWeight: '700', color: '#1A202C', letterSpacing: -0.3 },
    stepSubtitleLabelString: { fontSize: 13, color: '#718096', marginTop: 6, marginBottom: 24, lineHeight: 18 },
    formInputFieldLabelHeader: { fontSize: 13, fontWeight: '600', color: '#4A5568', marginTop: 16, marginBottom: 6 },
    formTextInputFieldBoxWrapper: { height: 46, borderRadius: 6, borderWidth: 1, borderColor: '#E2E8F0', paddingHorizontal: 12, fontSize: 14, color: '#1A202C', backgroundColor: '#FFFFFF', justifyContent: 'center' },
    dropdownSelectTouchable: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
    workflowExecutionActionTriggerButton: { height: 46, backgroundColor: '#005C8A', borderRadius: 6, justifyContent: 'center', alignItems: 'center', marginTop: 28 },
    actionTriggerLabelString: { fontSize: 14, fontWeight: '700', color: '#FFFFFF' },
    pickerBackdropDimBlurBackground: { flex: 1, backgroundColor: 'rgba(0,0,0,0.3)', justifyContent: 'center', alignItems: 'center', paddingHorizontal: 36 },
    pickerContainerCardElement: { width: '100%', backgroundColor: '#FFFFFF', borderRadius: Shapes.xl, padding: 20 },
    pickerTitleLabelHeader: { fontSize: 15, fontWeight: '700', marginBottom: 12, color: '#1A202C' },
    categoryItemRowSelectionLine: { paddingVertical: 12, borderBottomWidth: 1, borderBottomColor: '#F1F5F9' },
    categoryItemLabelRowText: { fontSize: 14, color: '#1A202C' }
});