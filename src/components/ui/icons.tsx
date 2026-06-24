import { ColorValue, StyleSheet, Text, View } from 'react-native';

interface IconProps {
  color?: string | ColorValue;
  size?: number;
}

export const MenuIcon = ({ color = '#000', size = 24 }: IconProps) => {
  const lineStyle = { backgroundColor: color, height: size * 0.08, borderRadius: 2 };
  return (
    <View style={[styles.container, { width: size, height: size, justifyContent: 'space-around', paddingVertical: size * 0.15 }]}>
      <View style={[lineStyle, { width: '80%', alignSelf: 'flex-start' }]} />
      <View style={[lineStyle, { width: '100%' }]} />
      <View style={[lineStyle, { width: '60%', alignSelf: 'flex-start' }]} />
    </View>
  );
};

export const ShoppingBagIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Handle */}
      <View style={{
        position: 'absolute',
        top: size * 0.1,
        width: size * 0.45,
        height: size * 0.45,
        borderRadius: size * 0.225,
        borderWidth: size * 0.09,
        borderColor: color,
        borderBottomColor: 'transparent',
      }} />
      {/* Bag Body */}
      <View style={{
        position: 'absolute',
        bottom: size * 0.1,
        width: size * 0.7,
        height: size * 0.6,
        borderRadius: size * 0.1,
        borderWidth: size * 0.09,
        borderColor: color,
        backgroundColor: 'transparent',
      }} />
    </View>
  );
};

export const SearchIcon = ({ color = '#000', size = 24 }: IconProps) => {
  const stroke = size * 0.08;
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <View style={{
        width: size * 0.5,
        height: size * 0.5,
        borderRadius: size * 0.25,
        borderWidth: stroke,
        borderColor: color,
        top: -size * 0.05,
        left: -size * 0.05,
      }} />
      <View style={{
        position: 'absolute',
        width: stroke,
        height: size * 0.4,
        backgroundColor: color,
        transform: [{ rotate: '-45deg' }],
        bottom: size * 0.1,
        right: size * 0.1,
        borderRadius: stroke / 2,
      }} />
    </View>
  );
};

export const FilterIcon = ({ color = '#000', size = 24 }: IconProps) => {
  const lineStyle = { backgroundColor: color, height: size * 0.08, borderRadius: 1 };
  return (
    <View style={[styles.container, { width: size, height: size, justifyContent: 'space-around', paddingVertical: size * 0.15 }]}>
      <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
        <View style={[lineStyle, { flex: 1 }]} />
        <View style={{ width: size * 0.2, height: size * 0.2, borderRadius: size * 0.1, borderWidth: size * 0.06, borderColor: color, backgroundColor: '#fff', marginHorizontal: size * 0.05 }} />
        <View style={[lineStyle, { flex: 2 }]} />
      </View>
      <View style={{ flexDirection: 'row', alignItems: 'center', width: '100%' }}>
        <View style={[lineStyle, { flex: 3 }]} />
        <View style={{ width: size * 0.2, height: size * 0.2, borderRadius: size * 0.1, borderWidth: size * 0.06, borderColor: color, backgroundColor: '#fff', marginHorizontal: size * 0.05 }} />
        <View style={[lineStyle, { flex: 1 }]} />
      </View>
    </View>
  );
};

export const HomeIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Roof */}
      <View style={{
        width: size * 0.65,
        height: size * 0.65,
        borderTopWidth: size * 0.08,
        borderLeftWidth: size * 0.08,
        borderColor: color,
        transform: [{ rotate: '45deg' }],
        position: 'absolute',
        top: size * 0.15,
      }} />
      {/* Base */}
      <View style={{
        width: size * 0.6,
        height: size * 0.5,
        borderWidth: size * 0.08,
        borderTopWidth: 0,
        borderColor: color,
        position: 'absolute',
        bottom: size * 0.1,
      }} />
    </View>
  );
};

export const ClockIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <View style={{
        width: size * 0.8,
        height: size * 0.8,
        borderRadius: size * 0.4,
        borderWidth: size * 0.08,
        borderColor: color,
        justifyContent: 'center',
        alignItems: 'center',
      }}>
        {/* Hour hand */}
        <View style={{
          position: 'absolute',
          width: size * 0.07,
          height: size * 0.25,
          backgroundColor: color,
          top: size * 0.15,
          borderRadius: 1,
        }} />
        {/* Minute hand */}
        <View style={{
          position: 'absolute',
          width: size * 0.22,
          height: size * 0.07,
          backgroundColor: color,
          right: size * 0.15,
          top: size * 0.32,
          borderRadius: 1,
        }} />
      </View>
    </View>
  );
};

export const CompassIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <View style={{
        width: size * 0.8,
        height: size * 0.8,
        borderRadius: size * 0.4,
        borderWidth: size * 0.08,
        borderColor: color,
        justifyContent: 'center',
        alignItems: 'center',
      }}>
        {/* Needle */}
        <View style={{
          width: size * 0.15,
          height: size * 0.45,
          backgroundColor: color,
          transform: [{ rotate: '45deg' }],
          borderRadius: 2,
        }} />
      </View>
    </View>
  );
};

export const PlusIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <View style={{ position: 'absolute', width: size * 0.7, height: size * 0.08, backgroundColor: color, borderRadius: 2 }} />
      <View style={{ position: 'absolute', height: size * 0.7, width: size * 0.08, backgroundColor: color, borderRadius: 2 }} />
    </View>
  );
};

export const PeopleIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Head */}
      <View style={{
        width: size * 0.36,
        height: size * 0.36,
        borderRadius: size * 0.18,
        borderWidth: size * 0.08,
        borderColor: color,
        position: 'absolute',
        top: size * 0.1,
      }} />
      {/* Shoulders */}
      <View style={{
        width: size * 0.75,
        height: size * 0.35,
        borderWidth: size * 0.08,
        borderColor: color,
        borderBottomWidth: 0,
        borderTopLeftRadius: size * 0.2,
        borderTopRightRadius: size * 0.2,
        position: 'absolute',
        bottom: size * 0.1,
      }} />
    </View>
  );
};

export const EnvelopeIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <View style={{
        width: size * 0.8,
        height: size * 0.55,
        borderWidth: size * 0.07,
        borderColor: color,
        borderRadius: 4,
        justifyContent: 'center',
      }}>
        {/* Inner V-shape folded flap */}
        <View style={{
          width: size * 0.45,
          height: size * 0.45,
          borderBottomWidth: size * 0.07,
          borderRightWidth: size * 0.07,
          borderColor: color,
          transform: [{ rotate: '45deg' }],
          position: 'absolute',
          top: -size * 0.2,
          alignSelf: 'center',
        }} />
      </View>
    </View>
  );
};

export const LockIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Shackle */}
      <View style={{
        width: size * 0.45,
        height: size * 0.45,
        borderWidth: size * 0.07,
        borderColor: color,
        borderBottomWidth: 0,
        borderTopLeftRadius: size * 0.22,
        borderTopRightRadius: size * 0.22,
        position: 'absolute',
        top: size * 0.08,
      }} />
      {/* Lock Body */}
      <View style={{
        width: size * 0.7,
        height: size * 0.5,
        borderWidth: size * 0.07,
        borderColor: color,
        borderRadius: 4,
        backgroundColor: '#fff',
        position: 'absolute',
        bottom: size * 0.08,
        justifyContent: 'center',
        alignItems: 'center',
      }}>
        {/* Keyhole */}
        <View style={{ width: size * 0.08, height: size * 0.18, backgroundColor: color, borderRadius: 1 }} />
      </View>
    </View>
  );
};

export const EyeIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Eye outer contour */}
      <View style={{
        width: size * 0.8,
        height: size * 0.5,
        borderRadius: size * 0.25,
        borderWidth: size * 0.07,
        borderColor: color,
        transform: [{ rotate: '0deg' }],
        justifyContent: 'center',
        alignItems: 'center',
      }}>
        {/* Pupil */}
        <View style={{
          width: size * 0.22,
          height: size * 0.22,
          borderRadius: size * 0.11,
          backgroundColor: color,
        }} />
      </View>
    </View>
  );
};

export const EyeOffIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Eye outer contour */}
      <View style={{
        width: size * 0.8,
        height: size * 0.5,
        borderRadius: size * 0.25,
        borderWidth: size * 0.07,
        borderColor: color,
        justifyContent: 'center',
        alignItems: 'center',
        opacity: 0.5,
      }}>
        {/* Pupil */}
        <View style={{
          width: size * 0.22,
          height: size * 0.22,
          borderRadius: size * 0.11,
          backgroundColor: color,
        }} />
      </View>
      {/* Diagonal Slash */}
      <View style={{
        position: 'absolute',
        width: size * 0.06,
        height: size * 0.8,
        backgroundColor: color,
        transform: [{ rotate: '45deg' }],
        borderRadius: 1,
      }} />
    </View>
  );
};

export const HeartIcon = ({ color = '#000', size = 24, filled = false }: IconProps & { filled?: boolean }) => {
  if (filled) {
    return (
      <View style={[styles.container, { width: size, height: size }]}>
        <Text style={{ fontSize: size * 0.85, color: '#e11d48', lineHeight: size, fontWeight: 'bold' }}>♥</Text>
      </View>
    );
  }
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Text style={{ fontSize: size * 0.85, color: color, lineHeight: size }}>♡</Text>
    </View>
  );
};

export const SparklesIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <Text style={{ fontSize: size * 0.75, color: color, fontWeight: 'bold', top: -size * 0.05 }}>✦</Text>
      <Text style={{ fontSize: size * 0.45, color: color, position: 'absolute', top: size * 0.1, right: size * 0.08 }}>✦</Text>
      <Text style={{ fontSize: size * 0.35, color: color, position: 'absolute', bottom: size * 0.15, left: size * 0.08 }}>✦</Text>
    </View>
  );
};

export const ChevronRightIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <View style={{
        width: size * 0.3,
        height: size * 0.3,
        borderTopWidth: size * 0.07,
        borderRightWidth: size * 0.07,
        borderColor: color,
        transform: [{ rotate: '45deg' }],
        left: -size * 0.05,
      }} />
    </View>
  );
};

export const ArrowLeftIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <View style={{
        width: size * 0.3,
        height: size * 0.3,
        borderBottomWidth: size * 0.07,
        borderLeftWidth: size * 0.07,
        borderColor: color,
        transform: [{ rotate: '45deg' }],
        left: size * 0.05,
      }} />
      <View style={{
        position: 'absolute',
        width: size * 0.55,
        height: size * 0.07,
        backgroundColor: color,
        borderRadius: 1,
      }} />
    </View>
  );
};

export const EditIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Pencil tip */}
      <View style={{
        width: size * 0.4,
        height: size * 0.4,
        borderWidth: size * 0.07,
        borderColor: color,
        transform: [{ rotate: '45deg' }],
        top: -size * 0.1,
      }} />
      {/* Pencil body */}
      <View style={{
        width: size * 0.15,
        height: size * 0.55,
        backgroundColor: color,
        transform: [{ rotate: '-45deg' }],
        bottom: size * 0.05,
      }} />
    </View>
  );
};

export const SettingsIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Outer circle */}
      <View style={{
        width: size * 0.7,
        height: size * 0.7,
        borderRadius: size * 0.35,
        borderWidth: size * 0.08,
        borderColor: color,
        justifyContent: 'center',
        alignItems: 'center',
      }}>
        {/* Inner circle */}
        <View style={{
          width: size * 0.22,
          height: size * 0.22,
          borderRadius: size * 0.11,
          backgroundColor: color,
        }} />
      </View>
      {/* Cog teeth */}
      {[0, 45, 90, 135].map((angle, idx) => (
        <View key={idx} style={{
          position: 'absolute',
          width: size * 0.8,
          height: size * 0.12,
          borderLeftWidth: size * 0.06,
          borderRightWidth: size * 0.06,
          borderColor: color,
          backgroundColor: 'transparent',
          transform: [{ rotate: `${angle}deg` }],
        }} />
      ))}
    </View>
  );
};

export const BriefcaseIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Handle */}
      <View style={{
        width: size * 0.3,
        height: size * 0.2,
        borderWidth: size * 0.07,
        borderBottomWidth: 0,
        borderColor: color,
        borderTopLeftRadius: 3,
        borderTopRightRadius: 3,
        position: 'absolute',
        top: size * 0.1,
      }} />
      {/* Body */}
      <View style={{
        width: size * 0.75,
        height: size * 0.5,
        borderWidth: size * 0.07,
        borderColor: color,
        borderRadius: 4,
        position: 'absolute',
        bottom: size * 0.15,
        justifyContent: 'center',
        alignItems: 'center',
      }}>
        {/* Lock clasp */}
        <View style={{ width: size * 0.1, height: size * 0.1, backgroundColor: color, borderRadius: 1 }} />
      </View>
    </View>
  );
};

export const GlobeIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <View style={{
        width: size * 0.8,
        height: size * 0.8,
        borderRadius: size * 0.4,
        borderWidth: size * 0.07,
        borderColor: color,
        justifyContent: 'center',
        alignItems: 'center',
      }}>
        {/* Latitude line */}
        <View style={{
          width: size * 0.74,
          height: size * 0.25,
          borderWidth: size * 0.07,
          borderLeftWidth: 0,
          borderRightWidth: 0,
          borderColor: color,
          position: 'absolute',
        }} />
        {/* Longitude line */}
        <View style={{
          width: size * 0.25,
          height: size * 0.74,
          borderWidth: size * 0.07,
          borderTopWidth: 0,
          borderBottomWidth: 0,
          borderColor: color,
          position: 'absolute',
        }} />
      </View>
    </View>
  );
};

export const LinkIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size, flexDirection: 'row', transform: [{ rotate: '45deg' }] }]}>
      {/* Link 1 */}
      <View style={{
        width: size * 0.45,
        height: size * 0.26,
        borderRadius: size * 0.13,
        borderWidth: size * 0.07,
        borderColor: color,
        marginRight: -size * 0.12,
      }} />
      {/* Link 2 */}
      <View style={{
        width: size * 0.45,
        height: size * 0.26,
        borderRadius: size * 0.13,
        borderWidth: size * 0.07,
        borderColor: color,
      }} />
    </View>
  );
};

export const PhoneIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      <View style={{
        width: size * 0.42,
        height: size * 0.75,
        borderWidth: size * 0.07,
        borderColor: color,
        borderRadius: 5,
        justifyContent: 'flex-end',
        alignItems: 'center',
        paddingBottom: size * 0.05,
      }}>
        {/* Ear piece */}
        <View style={{ position: 'absolute', top: size * 0.06, width: size * 0.12, height: size * 0.03, backgroundColor: color, borderRadius: 1 }} />
        {/* Home button */}
        <View style={{ width: size * 0.1, height: size * 0.1, borderRadius: size * 0.05, borderWidth: size * 0.03, borderColor: color }} />
      </View>
    </View>
  );
};

export const BellIcon = ({ color = '#000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Dome */}
      <View style={{
        width: size * 0.55,
        height: size * 0.45,
        borderWidth: size * 0.08,
        borderBottomWidth: 0,
        borderColor: color,
        borderTopLeftRadius: size * 0.275,
        borderTopRightRadius: size * 0.275,
        position: 'absolute',
        top: size * 0.15,
      }} />
      {/* Flange base */}
      <View style={{
        width: size * 0.7,
        height: size * 0.08,
        backgroundColor: color,
        borderRadius: 1,
        position: 'absolute',
        bottom: size * 0.25,
      }} />
      {/* Clapper */}
      <View style={{
        width: size * 0.2,
        height: size * 0.15,
        borderRadius: size * 0.1,
        backgroundColor: color,
        position: 'absolute',
        bottom: size * 0.12,
      }} />
    </View>
  );
};

export const TelegramIcon = ({ color = '#0088cc', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size }]}>
      {/* Telegram airplane representation */}
      <Text style={{ fontSize: size * 0.8, color, fontWeight: 'bold', transform: [{ rotate: '0deg' }] }}>✈</Text>
    </View>
  );
};

export const GoogleIcon = ({ color = '#4285F4', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size, justifyContent: 'center', alignItems: 'center' }]}>
      <Text style={{ fontSize: size * 0.8, color, fontWeight: '900', fontFamily: 'serif' }}>G</Text>
    </View>
  );
};

export const AppleIcon = ({ color = '#000000', size = 24 }: IconProps) => {
  return (
    <View style={[styles.container, { width: size, height: size, justifyContent: 'center', alignItems: 'center' }]}>
      <Text style={{ fontSize: size * 0.8, color, fontWeight: 'bold' }}></Text>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    justifyContent: 'center',
    alignItems: 'center',
    position: 'relative',
  },
});
