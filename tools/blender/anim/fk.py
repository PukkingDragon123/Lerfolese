# Pose checker for the clip scripts (plain python, no Blender): forward kinematics of a pose dict in the game's
# convention (three.js local Euler XYZ, rig units) on a dumped rig, to place hands on chins, mouths and apples.
#   from fk import FK; fk = FK('rig_kid.json'); fk.at(pose, 'handR', (0, -0.1, 0.05))  -> rig-space point
import json, math


def _mul(A, B):
    return [[sum(A[i][k] * B[k][j] for k in range(3)) for j in range(3)] for i in range(3)]


def _app(M, v):
    return [sum(M[i][k] * v[k] for k in range(3)) for i in range(3)]


def euler(e):
    x, y, z = e
    cx, sx, cy, sy, cz, sz = math.cos(x), math.sin(x), math.cos(y), math.sin(y), math.cos(z), math.sin(z)
    Rx = [[1, 0, 0], [0, cx, -sx], [0, sx, cx]]
    Ry = [[cy, 0, sy], [0, 1, 0], [-sy, 0, cy]]
    Rz = [[cz, -sz, 0], [sz, cz, 0], [0, 0, 1]]
    return _mul(_mul(Rx, Ry), Rz)  # three 'XYZ'


class FK:
    def __init__(self, path):
        J = json.load(open(path))
        self.b = {b['name']: b for b in J['bones']}

    def world(self, pose, name):
        """(rotation, position) of bone `name` in rig space"""
        b = self.b[name]
        p = b['parent']
        e = pose.get(name, (0, 0, 0))
        if name == 'hips':
            e = pose.get('hips', {}).get('rot', (0, 0, 0)) if isinstance(pose.get('hips'), dict) else (0, 0, 0)
        L = euler(e)
        if not p:
            loc = pose.get('hips', {}).get('loc', (0, 0, 0)) if isinstance(pose.get('hips'), dict) else (0, 0, 0)
            return L, [b['head'][i] + loc[i] for i in range(3)]
        R0, P0 = self.world(pose, p)
        off = _app(R0, b['local'])
        return _mul(R0, L), [P0[i] + off[i] for i in range(3)]

    def at(self, pose, name, local=(0, 0, 0)):
        R, Pp = self.world(pose, name)
        o = _app(R, local)
        return tuple(round(Pp[i] + o[i], 3) for i in range(3))
