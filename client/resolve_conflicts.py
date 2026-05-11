import sys

def resolve_incoming(filepath):
    with open(filepath, 'r', encoding='utf-8') as f:
        lines = f.readlines()
    
    output = []
    in_conflict = False
    in_incoming = False
    
    for line in lines:
        if line.startswith('<<<<<<<'):
            in_conflict = True
            in_incoming = False
            continue
        elif line.startswith('======='):
            in_incoming = True
            continue
        elif line.startswith('>>>>>>>'):
            in_conflict = False
            in_incoming = False
            continue
        
        if not in_conflict:
            output.append(line)
        elif in_incoming:
            output.append(line)
            
    with open(filepath, 'w', encoding='utf-8') as f:
        f.writelines(output)

if __name__ == "__main__":
    resolve_incoming(sys.argv[1])
