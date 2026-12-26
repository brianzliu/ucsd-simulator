"""Who the people are: 30 passers-by, three men and three women per family, plus the player."""

SKIN = {
    'white': {'m': 'young_caucasian_male', 'f': 'young_caucasian_female'},
    'east_asian': {'m': 'young_asian_male', 'f': 'young_asian_female'},
    'south_asian': {'m': 'young_caucasian_male2', 'f': 'young_caucasian_female2'},
    'hispanic': {'m': 'young_caucasian_male2', 'f': 'young_caucasian_female2'},
    'black': {'m': 'young_african_male', 'f': 'young_african_female'},
}
RACE = {
    'white': {'caucasian': 1.0},
    'east_asian': {'asian': 0.95, 'caucasian': 0.05},
    'south_asian': {'caucasian': 0.7, 'african': 0.2, 'asian': 0.1},
    'hispanic': {'caucasian': 0.6, 'asian': 0.28, 'african': 0.12},
    'black': {'african': 0.92, 'caucasian': 0.08},
}

# id, family, sex, (muscle, weight, height in metres, old), hair, top, bottom, shoes, brow, extras
ROWS = [
    ('white_m1', 'white', 'm', (0.55, 0.45, 1.86, 0), 'short02', 'tee', 'shorts', 'runners', 1, {'stubble': 0.35}),
    ('white_m2', 'white', 'm', (0.45, 0.62, 1.78, 0), 'short04', 'hoodie', 'jeans', 'sneakers', 8, {}),
    ('white_m3', 'white', 'm', (0.4, 0.55, 1.77, 0.45), 'short02', 'shirt', 'chinos', 'leather', 4, {'beard': 0.8}),
    ('white_f1', 'white', 'f', (0.45, 0.42, 1.71, 0), 'long01', 'tee_f', 'leggings', 'runners', 2, {}),
    ('white_f2', 'white', 'f', (0.4, 0.5, 1.64, 0), 'ponytail01', 'hoodie', 'denim_shorts', 'sneakers', 7, {}),
    ('white_f3', 'white', 'f', (0.35, 0.58, 1.67, 0.4), 'blunt_bob', 'jacket', 'jeans_f', 'boots_f', 3, {}),
    ('east_m1', 'east_asian', 'm', (0.45, 0.4, 1.73, 0), 'short04', 'tee_print', 'jeans', 'sneakers', 5, {}),
    ('east_m2', 'east_asian', 'm', (0.5, 0.52, 1.80, 0), 'short03', 'long', 'cargo', 'runners', 8, {}),
    ('east_m3', 'east_asian', 'm', (0.4, 0.45, 1.69, 0), 'short02', 'jacket', 'chinos', 'sneakers', 4, {}),
    ('east_f1', 'east_asian', 'f', (0.4, 0.38, 1.61, 0), 'straight_bangs', 'sweater', 'jeans_f', 'sneakers', 7, {}),
    ('east_f2', 'east_asian', 'f', (0.42, 0.42, 1.57, 0), 'curled_bob', 'tee_f_print', 'denim_shorts', 'runners', 3, {}),
    ('east_f3', 'east_asian', 'f', (0.4, 0.48, 1.68, 0), 'ponytail01', 'jacket', 'leggings', 'sneakers', 11, {}),
    ('south_m1', 'south_asian', 'm', (0.45, 0.48, 1.77, 0), 'short02', 'shirt', 'jeans', 'sneakers', 9, {'beard': 0.7}),
    ('south_m2', 'south_asian', 'm', (0.4, 0.58, 1.72, 0), 'short01', 'hoodie', 'cargo', 'runners', 1, {'stubble': 0.6}),
    ('south_m3', 'south_asian', 'm', (0.4, 0.6, 1.74, 0.5), 'short04', 'suit', 'suit', 'leather', 8, {'beard': 0.6}),
    ('south_f1', 'south_asian', 'f', (0.4, 0.45, 1.62, 0), 'braid01', 'tee_f', 'jeans_f', 'sneakers', 12, {}),
    ('south_f2', 'south_asian', 'f', (0.38, 0.52, 1.66, 0), 'long01', 'hoodie', 'leggings', 'runners', 2, {}),
    ('south_f3', 'south_asian', 'f', (0.38, 0.55, 1.60, 0.3), 'curled_bob', 'blouse', 'chinos', 'boots_f', 10, {}),
    ('hisp_m1', 'hispanic', 'm', (0.58, 0.5, 1.75, 0), 'short01', 'tee', 'chinos', 'sneakers', 1, {'stubble': 0.5}),
    ('hisp_m2', 'hispanic', 'm', (0.5, 0.68, 1.70, 0), 'short02', 'tee_print', 'shorts', 'runners', 8, {'beard': 0.5}),
    ('hisp_m3', 'hispanic', 'm', (0.5, 0.45, 1.79, 0), 'short04', 'long', 'jeans', 'sneakers', 5, {}),
    ('hisp_f1', 'hispanic', 'f', (0.42, 0.48, 1.63, 0), 'long01', 'camisole', 'jeans_f', 'sneakers', 3, {}),
    ('hisp_f2', 'hispanic', 'f', (0.42, 0.6, 1.58, 0), 'ponytail01', 'tee_f_print', 'leggings', 'runners', 12, {}),
    ('hisp_f3', 'hispanic', 'f', (0.4, 0.45, 1.67, 0), 'braid01', 'sweater', 'denim_shorts', 'sneakers', 2, {}),
    ('black_m1', 'black', 'm', (0.6, 0.45, 1.88, 0), 'short01', 'hoodie', 'shorts', 'runners', 1, {}),
    ('black_m2', 'black', 'm', (0.5, 0.5, 1.79, 0), 'afro01', 'tee', 'jeans', 'sneakers', 8, {'stubble': 0.4}),
    ('black_m3', 'black', 'm', (0.5, 0.56, 1.82, 0.35), 'short01', 'shirt', 'chinos', 'leather', 4, {'beard': 0.7}),
    ('black_f1', 'black', 'f', (0.45, 0.45, 1.68, 0), 'afro01', 'tee_f', 'jeans_f', 'sneakers', 11, {}),
    ('black_f2', 'black', 'f', (0.45, 0.52, 1.73, 0), 'braid01', 'hoodie', 'leggings', 'runners', 3, {}),
    ('black_f3', 'black', 'f', (0.42, 0.48, 1.62, 0), 'blunt_bob', 'long', 'denim_shorts', 'sneakers', 12, {}),
    ('player', 'hispanic', 'm', (0.55, 0.45, 1.80, 0), 'short02', 'hoodie_ucsd', 'jeans', 'runners', 1, {'stubble': 0.25}),
]

IRIS = {'white': ['blue', 'green', 'brownlight'], 'hispanic': ['brown', 'brownlight', 'brown']}

# Hair colour baked into brows and beards; the runtime tint for the hair follows it.
HAIR = {
    'white': [0x6e4a2c, 0x4a3020, 0x7a6a58], 'east_asian': [0x1c1614, 0x241b17, 0x1a1514],
    'south_asian': [0x17120f, 0x1e1613, 0x3a332e], 'hispanic': [0x2a1c15, 0x1d1512, 0x3a261a],
    'black': [0x14100e, 0x1a1411, 0x17120f],
}

SYSTEM = 'system/clothes/'
GARMENTS = {
    # name: folder, piece, texture mode, (normal, ao), options
    'tee': (SYSTEM + 'male_casualsuit04', 'top', 'plain', {}),
    'tee_print': (SYSTEM + 'male_casualsuit04', 'top', 'plain', {'print': 'trident'}),
    'long': (SYSTEM + 'male_casualsuit02', 'top', 'plain', {}),
    'hoodie': (SYSTEM + 'male_casualsuit02', 'top', 'plain', {'loose': 0.11, 'hood': True}),
    'hoodie_ucsd': (SYSTEM + 'male_casualsuit02', 'top', 'plain', {'loose': 0.11, 'hood': True, 'print': 'ucsd'}),
    'shirt': (SYSTEM + 'male_casualsuit03', 'top', 'grey', {}),
    'jacket': (SYSTEM + 'male_casualsuit05', 'top', 'grey', {}),
    'sweater': ('shirts01/clothes/toigo_fisherman_sweater', 'all', 'grey', {}),
    'camisole': ('shirts01/clothes/toigo_camisole_top', 'all', 'plain', {}),
    'tee_f': (SYSTEM + 'female_casualsuit01', 'top', 'plain', {}),
    'tee_f_print': (SYSTEM + 'female_casualsuit01', 'top', 'plain', {'print': 'trident'}),
    'blouse': (SYSTEM + 'female_elegantsuit01', 'top', 'grey', {}),
    'suit': (SYSTEM + 'male_elegantsuit01', 'all', 'colour', {}),
    'jeans': (SYSTEM + 'male_casualsuit04', 'bottom', 'colour', {}),
    'jeans_f': (SYSTEM + 'female_casualsuit01', 'bottom', 'colour', {}),
    'chinos': ('pants01/clothes/toigo_wool_pants', 'all', 'grey', {}),
    'cargo': ('pants01/clothes/cortu_cargo_pants', 'all', 'grey', {}),
    'shorts': (SYSTEM + 'male_casualsuit04', 'bottom', 'plain', {'cut': True}),
    'denim_shorts': (SYSTEM + 'female_casualsuit02', 'bottom', 'colour', {}),
    'leggings': (SYSTEM + 'female_sportsuit01', 'bottom', 'plain', {}),
    'runners': (SYSTEM + 'shoes05', 'all', 'colour', {}),
    'sneakers': (SYSTEM + 'shoes06', 'all', 'grey', {}),
    'leather': (SYSTEM + 'shoes01', 'all', 'colour', {}),
    'boots_f': ('shoes01/clothes/toigo_ankle_boots_female', 'all', 'grey', {}),
}
HAIR_FOLDERS = {
    'blunt_bob': 'hair01/hair/toigo_blunt_bob', 'curled_bob': 'hair01/hair/toigo_curled_under_bob',
    'straight_bangs': 'hair01/hair/cortu_straight_bangs',
}
# Garments that share a sheet with another one.
SAME_LAYER = {'hoodie': 'long'}
