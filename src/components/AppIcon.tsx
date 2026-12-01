import { StyleSheet, View } from 'react-native';

import type { IconName } from '@/types';

interface AppIconProps {
  name: IconName;
  size?: number;
  color?: string;
}

/**
 * Dependency-free geometric vector-style icon primitive rendered with React Native Views
 * so icons look identical across all Android devices without extra icon packages.
 */
export function AppIcon({ name, size = 20, color = '#1D4ED8' }: AppIconProps) {
  const stroke = Math.max(1.75, size * 0.1);

  switch (name) {
    case 'dashboard': {
      const cell = size * 0.34;
      const gap = size * 0.12;
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View style={{ flexDirection: 'row', gap }}>
            <View style={{ width: cell, height: cell, borderRadius: 2, borderWidth: stroke, borderColor: color }} />
            <View style={{ width: cell, height: cell, borderRadius: 2, borderWidth: stroke, borderColor: color }} />
          </View>
          <View style={{ flexDirection: 'row', gap, marginTop: gap }}>
            <View style={{ width: cell, height: cell, borderRadius: 2, borderWidth: stroke, borderColor: color }} />
            <View style={{ width: cell, height: cell, borderRadius: 2, backgroundColor: color }} />
          </View>
        </View>
      );
    }

    case 'user':
    case 'users':
    case 'userPlus':
    case 'userCheck': {
      const headSize = size * 0.36;
      const bodyW = size * 0.64;
      const bodyH = size * 0.32;
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View
            style={{
              width: headSize,
              height: headSize,
              borderRadius: headSize / 2,
              borderWidth: stroke,
              borderColor: color,
            }}
          />
          <View
            style={{
              width: bodyW,
              height: bodyH,
              marginTop: size * 0.08,
              borderTopLeftRadius: bodyW / 2,
              borderTopRightRadius: bodyW / 2,
              borderWidth: stroke,
              borderBottomWidth: 0,
              borderColor: color,
            }}
          />
          {name === 'userPlus' ? (
            <View style={[styles.badgeOverlay, { right: 0, top: 1 }]}>
              <View style={{ width: size * 0.24, height: stroke, backgroundColor: color }} />
              <View
                style={{
                  position: 'absolute',
                  width: stroke,
                  height: size * 0.24,
                  backgroundColor: color,
                }}
              />
            </View>
          ) : null}
          {name === 'userCheck' ? (
            <View
              style={{
                position: 'absolute',
                right: 0,
                top: 1,
                width: size * 0.26,
                height: size * 0.14,
                borderLeftWidth: stroke,
                borderBottomWidth: stroke,
                borderColor: color,
                transform: [{ rotate: '-45deg' }],
              }}
            />
          ) : null}
          {name === 'users' ? (
            <View
              style={{
                position: 'absolute',
                right: 0,
                top: size * 0.16,
                width: size * 0.22,
                height: size * 0.22,
                borderRadius: size * 0.11,
                borderWidth: stroke * 0.85,
                borderColor: color,
              }}
            />
          ) : null}
        </View>
      );
    }

    case 'wallet':
    case 'creditCard': {
      const w = size * 0.86;
      const h = size * 0.64;
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View
            style={{
              width: w,
              height: h,
              borderRadius: 4,
              borderWidth: stroke,
              borderColor: color,
              justifyContent: name === 'creditCard' ? 'flex-start' : 'center',
              paddingTop: name === 'creditCard' ? h * 0.22 : 0,
            }}
          >
            {name === 'creditCard' ? (
              <View style={{ width: '100%', height: stroke, backgroundColor: color }} />
            ) : (
              <View
                style={{
                  alignSelf: 'flex-end',
                  marginRight: 2,
                  width: size * 0.22,
                  height: size * 0.16,
                  borderRadius: 2,
                  backgroundColor: color,
                }}
              />
            )}
          </View>
        </View>
      );
    }

    case 'clock': {
      const d = size * 0.82;
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View
            style={[
              styles.center,
              {
                width: d,
                height: d,
                borderRadius: d / 2,
                borderWidth: stroke,
                borderColor: color,
              },
            ]}
          >
            <View
              style={{
                position: 'absolute',
                top: d * 0.18,
                width: stroke,
                height: d * 0.26,
                backgroundColor: color,
                borderRadius: 1,
              }}
            />
            <View
              style={{
                position: 'absolute',
                right: d * 0.2,
                width: d * 0.24,
                height: stroke,
                backgroundColor: color,
                borderRadius: 1,
              }}
            />
          </View>
        </View>
      );
    }

    case 'truck': {
      const wheel = size * 0.22;
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View style={{ flexDirection: 'row', alignItems: 'flex-end' }}>
            <View
              style={{
                width: size * 0.52,
                height: size * 0.46,
                borderWidth: stroke,
                borderColor: color,
                borderRadius: 2,
              }}
            />
            <View
              style={{
                width: size * 0.28,
                height: size * 0.34,
                borderWidth: stroke,
                borderLeftWidth: 0,
                borderColor: color,
                borderTopRightRadius: 4,
                borderBottomRightRadius: 2,
              }}
            />
          </View>
          <View
            style={{
              flexDirection: 'row',
              justifyContent: 'space-between',
              width: size * 0.64,
              marginTop: 1,
            }}
          >
            <View style={{ width: wheel, height: wheel, borderRadius: wheel / 2, borderWidth: stroke, borderColor: color }} />
            <View style={{ width: wheel, height: wheel, borderRadius: wheel / 2, borderWidth: stroke, borderColor: color }} />
          </View>
        </View>
      );
    }

    case 'route': {
      const dot = size * 0.22;
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View style={{ width: size * 0.72, height: size * 0.72, justifyContent: 'space-between' }}>
            <View style={{ width: dot, height: dot, borderRadius: dot / 2, backgroundColor: color }} />
            <View
              style={{
                alignSelf: 'center',
                width: size * 0.44,
                height: stroke,
                backgroundColor: color,
                transform: [{ rotate: '-35deg' }],
              }}
            />
            <View
              style={{
                alignSelf: 'flex-end',
                width: dot,
                height: dot,
                borderRadius: dot / 2,
                borderWidth: stroke,
                borderColor: color,
              }}
            />
          </View>
        </View>
      );
    }

    case 'fileText': {
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.68,
              height: size * 0.84,
              borderRadius: 3,
              borderWidth: stroke,
              borderColor: color,
              justifyContent: 'center',
              paddingHorizontal: size * 0.12,
              gap: size * 0.1,
            }}
          >
            <View style={{ width: '100%', height: stroke, backgroundColor: color }} />
            <View style={{ width: '100%', height: stroke, backgroundColor: color }} />
            <View style={{ width: '65%', height: stroke, backgroundColor: color }} />
          </View>
        </View>
      );
    }

    case 'barChart': {
      return (
        <View
          style={{
            width: size,
            height: size,
            flexDirection: 'row',
            alignItems: 'flex-end',
            justifyContent: 'center',
            gap: size * 0.1,
            paddingBottom: size * 0.12,
          }}
        >
          <View style={{ width: size * 0.18, height: size * 0.34, borderRadius: 2, backgroundColor: color }} />
          <View style={{ width: size * 0.18, height: size * 0.68, borderRadius: 2, backgroundColor: color }} />
          <View style={{ width: size * 0.18, height: size * 0.5, borderRadius: 2, backgroundColor: color }} />
        </View>
      );
    }

    case 'settings': {
      const outer = size * 0.78;
      const inner = size * 0.28;
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View
            style={[
              styles.center,
              {
                width: outer,
                height: outer,
                borderRadius: outer / 2,
                borderWidth: stroke * 1.25,
                borderColor: color,
              },
            ]}
          >
            <View
              style={{
                width: inner,
                height: inner,
                borderRadius: inner / 2,
                backgroundColor: color,
              }}
            />
          </View>
        </View>
      );
    }

    case 'chevronRight': {
      const leg = size * 0.38;
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View
            style={{
              width: leg,
              height: leg,
              borderTopWidth: stroke,
              borderRightWidth: stroke,
              borderColor: color,
              transform: [{ rotate: '45deg' }],
              marginLeft: -leg * 0.25,
            }}
          />
        </View>
      );
    }

    case 'arrowLeft': {
      const head = size * 0.36;
      return (
        <View style={[styles.center, { width: size, height: size, flexDirection: 'row' }]}>
          <View
            style={{
              width: head,
              height: head,
              borderBottomWidth: stroke,
              borderLeftWidth: stroke,
              borderColor: color,
              transform: [{ rotate: '45deg' }],
              marginRight: -head * 0.45,
            }}
          />
          <View style={{ width: size * 0.56, height: stroke, backgroundColor: color, borderRadius: 1 }} />
        </View>
      );
    }

    case 'search': {
      const lens = size * 0.58;
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View
            style={{
              width: lens,
              height: lens,
              borderRadius: lens / 2,
              borderWidth: stroke,
              borderColor: color,
              marginTop: -size * 0.1,
              marginLeft: -size * 0.1,
            }}
          />
          <View
            style={{
              position: 'absolute',
              right: size * 0.14,
              bottom: size * 0.16,
              width: size * 0.3,
              height: stroke,
              backgroundColor: color,
              borderRadius: 1,
              transform: [{ rotate: '45deg' }],
            }}
          />
        </View>
      );
    }

    case 'plus': {
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View style={{ width: size * 0.68, height: stroke, backgroundColor: color, borderRadius: 1 }} />
          <View
            style={{
              position: 'absolute',
              width: stroke,
              height: size * 0.68,
              backgroundColor: color,
              borderRadius: 1,
            }}
          />
        </View>
      );
    }

    case 'check': {
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.56,
              height: size * 0.3,
              borderLeftWidth: stroke,
              borderBottomWidth: stroke,
              borderColor: color,
              transform: [{ rotate: '-45deg' }],
              marginTop: -size * 0.08,
            }}
          />
        </View>
      );
    }

    case 'x': {
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.68,
              height: stroke,
              backgroundColor: color,
              borderRadius: 1,
              transform: [{ rotate: '45deg' }],
            }}
          />
          <View
            style={{
              position: 'absolute',
              width: size * 0.68,
              height: stroke,
              backgroundColor: color,
              borderRadius: 1,
              transform: [{ rotate: '-45deg' }],
            }}
          />
        </View>
      );
    }

    case 'edit': {
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.62,
              height: size * 0.22,
              borderWidth: stroke,
              borderColor: color,
              borderRadius: 2,
              transform: [{ rotate: '-45deg' }],
              marginBottom: size * 0.1,
            }}
          />
          <View
            style={{
              position: 'absolute',
              bottom: size * 0.12,
              width: size * 0.68,
              height: stroke,
              backgroundColor: color,
              borderRadius: 1,
            }}
          />
        </View>
      );
    }

    case 'phone': {
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.54,
              height: size * 0.82,
              borderRadius: 3,
              borderWidth: stroke,
              borderColor: color,
              justifyContent: 'flex-end',
              alignItems: 'center',
              paddingBottom: 2,
            }}
          >
            <View style={{ width: size * 0.18, height: stroke, backgroundColor: color, borderRadius: 1 }} />
          </View>
        </View>
      );
    }

    case 'mapPin': {
      const head = size * 0.54;
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View
            style={[
              styles.center,
              {
                width: head,
                height: head,
                borderRadius: head / 2,
                borderWidth: stroke,
                borderColor: color,
                marginTop: -size * 0.14,
              },
            ]}
          >
            <View style={{ width: size * 0.16, height: size * 0.16, borderRadius: 4, backgroundColor: color }} />
          </View>
          <View
            style={{
              width: stroke,
              height: size * 0.24,
              backgroundColor: color,
              borderRadius: 1,
              marginTop: -1,
            }}
          />
        </View>
      );
    }

    case 'calendar': {
      return (
        <View style={[styles.center, { width: size, height: size }]}>
          <View
            style={{
              width: size * 0.78,
              height: size * 0.72,
              borderRadius: 3,
              borderWidth: stroke,
              borderColor: color,
              paddingTop: size * 0.18,
            }}
          >
            <View style={{ width: '100%', height: stroke, backgroundColor: color }} />
          </View>
        </View>
      );
    }
  }
}

const styles = StyleSheet.create({
  center: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    width: 8,
    height: 8,
  },
});
